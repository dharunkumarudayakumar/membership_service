import nodemailer from 'nodemailer';
import { db } from '../../shared/src/database/connection';
import { logger } from '../../shared/src/utils/logger';

export interface DiscountNotificationData {
  customer_id: number;
  company_id: number;
  customer_email: string;
  customer_name: string;
  transaction_amount: number;
  discount_amount: number;
  discount_percentage: number;
  final_amount: number;
}

export interface MembershipNotificationData {
  customer_id: number;
  company_id: number;
  email: string;
  membership_status: string;
  discount_percentage: number;
}

export interface NotificationRecord {
  id?: number;
  customer_id: number;
  company_id: number;
  notification_type: 'discount_applied' | 'membership_expiring' | 'membership_expired' | 'welcome';
  email: string;
  subject: string;
  message: string;
  status: 'pending' | 'sent' | 'failed';
  sent_at?: Date;
  created_at?: Date;
}

export class NotificationService {
  private static transporter: nodemailer.Transporter;

  static initializeTransporter(): void {
    this.transporter = nodemailer.createTransporter({
      host: process.env.SMTP_HOST || 'smtp.gmail.com',
      port: parseInt(process.env.SMTP_PORT || '587'),
      secure: false, // true for 465, false for other ports
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS
      }
    });
  }

  static async sendDiscountNotification(data: DiscountNotificationData): Promise<void> {
    try {
      const subject = 'Discount Applied - Thank You!';
      const message = `
        Dear ${data.customer_name},

        Thank you for your purchase! Your membership discount has been applied successfully.

        Transaction Details:
        - Original Amount: $${data.transaction_amount.toFixed(2)}
        - Discount Applied: $${data.discount_amount.toFixed(2)} (${data.discount_percentage}%)
        - Final Amount: $${data.final_amount.toFixed(2)}

        We appreciate your continued membership and look forward to serving you again!

        Best regards,
        Your Membership Team
      `;

      await this.sendEmail(data.customer_email, subject, message, 'discount_applied', data.customer_id, data.company_id);

      logger.info('Discount notification sent successfully', {
        customerId: data.customer_id,
        customerEmail: data.customer_email,
        discountAmount: data.discount_amount
      });
    } catch (error) {
      logger.error('Error sending discount notification:', error);
      throw error;
    }
  }

  static async sendWelcomeNotification(data: MembershipNotificationData): Promise<void> {
    try {
      const subject = 'Welcome to Our Membership Program!';
      const message = `
        Welcome to our membership program!

        Your membership has been successfully created with a ${data.discount_percentage}% discount on all purchases.

        We're excited to have you as a member and look forward to providing you with excellent service and exclusive benefits.

        If you have any questions about your membership, please don't hesitate to contact us.

        Best regards,
        Your Membership Team
      `;

      await this.sendEmail(data.email, subject, message, 'welcome', data.customer_id, data.company_id);

      logger.info('Welcome notification sent successfully', {
        customerId: data.customer_id,
        customerEmail: data.email
      });
    } catch (error) {
      logger.error('Error sending welcome notification:', error);
      throw error;
    }
  }

  static async sendExpiryNotification(data: MembershipNotificationData): Promise<void> {
    try {
      const subject = 'Membership Expiry Notice';
      const message = `
        Dear Member,

        We wanted to inform you that your membership has expired.

        To continue enjoying your ${data.discount_percentage}% discount and other member benefits, please renew your membership.

        If you have any questions or need assistance with renewal, please contact us.

        Best regards,
        Your Membership Team
      `;

      await this.sendEmail(data.email, subject, message, 'membership_expired', data.customer_id, data.company_id);

      logger.info('Expiry notification sent successfully', {
        customerId: data.customer_id,
        customerEmail: data.email
      });
    } catch (error) {
      logger.error('Error sending expiry notification:', error);
      throw error;
    }
  }

  static async sendExpiringMembershipNotification(customerId: number, companyId: number, email: string, daysUntilExpiry: number): Promise<void> {
    try {
      const subject = 'Membership Expiring Soon';
      const message = `
        Dear Member,

        Your membership will expire in ${daysUntilExpiry} days.

        To continue enjoying your member benefits and discounts, please renew your membership before the expiration date.

        If you have any questions or need assistance with renewal, please contact us.

        Best regards,
        Your Membership Team
      `;

      await this.sendEmail(email, subject, message, 'membership_expiring', customerId, companyId);

      logger.info('Expiring membership notification sent successfully', {
        customerId,
        customerEmail: email,
        daysUntilExpiry
      });
    } catch (error) {
      logger.error('Error sending expiring membership notification:', error);
      throw error;
    }
  }

  private static async sendEmail(
    to: string, 
    subject: string, 
    message: string, 
    notificationType: string,
    customerId: number,
    companyId: number
  ): Promise<void> {
    try {
      // Initialize transporter if not already done
      if (!this.transporter) {
        this.initializeTransporter();
      }

      // Record notification in database
      const notificationId = await this.recordNotification({
        customer_id: customerId,
        company_id: companyId,
        notification_type: notificationType as any,
        email: to,
        subject,
        message,
        status: 'pending'
      });

      // Send email
      const mailOptions = {
        from: process.env.SMTP_USER,
        to: to,
        subject: subject,
        text: message,
        html: message.replace(/\n/g, '<br>')
      };

      const info = await this.transporter.sendMail(mailOptions);

      // Update notification status to sent
      await this.updateNotificationStatus(notificationId, 'sent');

      logger.info('Email sent successfully', {
        messageId: info.messageId,
        notificationId,
        to
      });
    } catch (error) {
      logger.error('Error sending email:', error);
      
      // Update notification status to failed
      if (customerId && companyId) {
        await this.updateNotificationStatus(customerId, 'failed');
      }
      
      throw error;
    }
  }

  private static async recordNotification(notification: Omit<NotificationRecord, 'id' | 'created_at'>): Promise<number> {
    try {
      const sql = `
        INSERT INTO notifications (
          customer_id, company_id, notification_type, email, subject, message, status
        ) VALUES (?, ?, ?, ?, ?, ?, ?)
      `;

      const params = [
        notification.customer_id,
        notification.company_id,
        notification.notification_type,
        notification.email,
        notification.subject,
        notification.message,
        notification.status
      ];

      const result = await db.query(sql, params);
      return (result as any)[0].insertId;
    } catch (error) {
      logger.error('Error recording notification:', error);
      throw error;
    }
  }

  private static async updateNotificationStatus(notificationId: number, status: 'sent' | 'failed'): Promise<void> {
    try {
      const sql = `
        UPDATE notifications 
        SET status = ?, sent_at = CURRENT_TIMESTAMP 
        WHERE id = ?
      `;

      await db.query(sql, [status, notificationId]);
    } catch (error) {
      logger.error('Error updating notification status:', error);
      throw error;
    }
  }

  static async getNotificationHistory(customerId: number, companyId: number): Promise<NotificationRecord[]> {
    try {
      const sql = `
        SELECT * FROM notifications 
        WHERE customer_id = ? AND company_id = ? 
        ORDER BY created_at DESC 
        LIMIT 50
      `;

      const result = await db.query<NotificationRecord>(sql, [customerId, companyId]);
      return result;
    } catch (error) {
      logger.error('Error getting notification history:', error);
      throw error;
    }
  }

  static async getNotificationStats(companyId: number): Promise<any> {
    try {
      const sql = `
        SELECT 
          notification_type,
          status,
          COUNT(*) as count
        FROM notifications 
        WHERE company_id = ? 
        GROUP BY notification_type, status
      `;

      const result = await db.query(sql, [companyId]);
      return result;
    } catch (error) {
      logger.error('Error getting notification stats:', error);
      throw error;
    }
  }

  static async resendFailedNotifications(): Promise<void> {
    try {
      const sql = `
        SELECT * FROM notifications 
        WHERE status = 'failed' 
        AND created_at >= DATE_SUB(NOW(), INTERVAL 24 HOUR)
      `;

      const failedNotifications = await db.query<NotificationRecord>(sql);

      for (const notification of failedNotifications) {
        try {
          await this.sendEmail(
            notification.email,
            notification.subject,
            notification.message,
            notification.notification_type,
            notification.customer_id,
            notification.company_id
          );
        } catch (error) {
          logger.error('Error resending failed notification:', error);
        }
      }

      logger.info('Failed notifications retry completed', { count: failedNotifications.length });
    } catch (error) {
      logger.error('Error resending failed notifications:', error);
      throw error;
    }
  }
} 
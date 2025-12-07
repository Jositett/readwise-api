import { z } from 'zod'

export interface EmailTemplate {
  subject: string
  html: string
  text: string
}

export class EmailService {
  private resendApiKey: string
  private fromEmail: string
  private fromName: string

  constructor() {
    this.resendApiKey = process.env.RESEND_API_KEY || ''
    this.fromEmail = process.env.FROM_EMAIL || 'noreply@readwise.com'
    this.fromName = process.env.FROM_NAME || 'ReadWise'
  }

  private async sendEmail(to: string, template: EmailTemplate): Promise<void> {
    if (!this.resendApiKey) {
      console.warn('Resend API key not configured, skipping email send')
      return
    }

    try {
      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.resendApiKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          from: `${this.fromName} <${this.fromEmail}>`,
          to: [to],
          subject: template.subject,
          text: template.text,
          html: template.html
        })
      })

      if (!response.ok) {
        throw new Error(`Resend API error: ${response.status}`)
      }
    } catch (error) {
      console.error('Failed to send email:', error)
      throw new Error('Failed to send email')
    }
  }

  private generateEmailVerificationTemplate(username: string, token: string): EmailTemplate {
    const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:3000'
    const verificationUrl = `${frontendUrl}/verify-email?token=${token}`

    const subject = 'Verify your Readera account'

    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">
        <title>Verify your Readera account</title>
        <style>
          body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { text-align: center; padding: 20px 0; }
          .content { background: #f9f9f9; padding: 30px; border-radius: 8px; }
          .button { display: inline-block; padding: 12px 30px; background: #007bff; color: white; text-decoration: none; border-radius: 5px; margin: 20px 0; }
          .footer { text-align: center; padding: 20px 0; color: #666; font-size: 12px; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>Welcome to Readera, ${username}!</h1>
          </div>
          <div class="content">
            <p>Thank you for signing up. To complete your registration and start reading, please verify your email address by clicking the button below:</p>
            <a href="${verificationUrl}" class="button">Verify Email Address</a>
            <p>Or copy and paste this link into your browser:</p>
            <p><a href="${verificationUrl}">${verificationUrl}</a></p>
            <p>This verification link will expire in 24 hours for security reasons.</p>
          </div>
          <div class="footer">
            <p>If you didn't create an account with Readera, please ignore this email.</p>
            <p>&copy; ${new Date().getFullYear()} Readera. All rights reserved.</p>
          </div>
        </div>
      </body>
      </html>
    `

    const text = `
Welcome to Readera, ${username}!

Thank you for signing up. To complete your registration and start reading, please verify your email address by visiting this link:

${verificationUrl}

This verification link will expire in 24 hours for security reasons.

If you didn't create an account with Readera, please ignore this email.

Best regards,
The Readera Team
    `

    return { subject, html, text }
  }

  private generatePasswordResetTemplate(username: string, token: string): EmailTemplate {
    const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:3000'
    const resetUrl = `${frontendUrl}/reset-password?token=${token}`

    const subject = 'Reset your Readera password'

    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">
        <title>Reset your Readera password</title>
        <style>
          body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { text-align: center; padding: 20px 0; }
          .content { background: #f9f9f9; padding: 30px; border-radius: 8px; }
          .button { display: inline-block; padding: 12px 30px; background: #dc3545; color: white; text-decoration: none; border-radius: 5px; margin: 20px 0; }
          .footer { text-align: center; padding: 20px 0; color: #666; font-size: 12px; }
          .warning { background: #fff3cd; padding: 15px; border-radius: 5px; margin: 20px 0; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>Password Reset Request</h1>
          </div>
          <div class="content">
            <p>Hello ${username},</p>
            <p>We received a request to reset the password for your Readera account. If you made this request, click the button below to reset your password:</p>
            <a href="${resetUrl}" class="button">Reset Password</a>
            <p>Or copy and paste this link into your browser:</p>
            <p><a href="${resetUrl}">${resetUrl}</a></p>
            <div class="warning">
              <strong>Security Notice:</strong> This password reset link will expire in 1 hour for security reasons.
            </div>
            <p>If you didn't request a password reset, you can safely ignore this email. Your password will not be changed.</p>
          </div>
          <div class="footer">
            <p>&copy; ${new Date().getFullYear()} Readera. All rights reserved.</p>
          </div>
        </div>
      </body>
      </html>
    `

    const text = `
Password Reset Request

Hello ${username},

We received a request to reset the password for your Readera account. If you made this request, visit this link to reset your password:

${resetUrl}

Security Notice: This password reset link will expire in 1 hour for security reasons.

If you didn't request a password reset, you can safely ignore this email. Your password will not be changed.

Best regards,
The Readera Team
    `

    return { subject, html, text }
  }

  private generatePasswordResetConfirmationTemplate(username: string): EmailTemplate {
    const subject = 'Your Readera password has been reset'

    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">
        <title>Your Readera password has been reset</title>
        <style>
          body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { text-align: center; padding: 20px 0; }
          .content { background: #f9f9f9; padding: 30px; border-radius: 8px; }
          .success { background: #d4edda; padding: 15px; border-radius: 5px; margin: 20px 0; }
          .footer { text-align: center; padding: 20px 0; color: #666; font-size: 12px; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>Password Reset Successful</h1>
          </div>
          <div class="content">
            <p>Hello ${username},</p>
            <div class="success">
              <strong>Success!</strong> Your Readera account password has been successfully reset.
            </div>
            <p>You can now log in to your Readera account using your new password.</p>
            <p>If you didn't make this change, please contact our support team immediately.</p>
          </div>
          <div class="footer">
            <p>&copy; ${new Date().getFullYear()} Readera. All rights reserved.</p>
          </div>
        </div>
      </body>
      </html>
    `

    const text = `
Password Reset Successful

Hello ${username},

Your Readera account password has been successfully reset.

You can now log in to your Readera account using your new password.

If you didn't make this change, please contact our support team immediately.

Best regards,
The Readera Team
    `

    return { subject, html, text }
  }

  private generateWelcomeTemplate(username: string): EmailTemplate {
    const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:3000'

    const subject = 'Welcome to Readera - Start your reading journey!'

    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">
        <title>Welcome to Readera</title>
        <style>
          body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { text-align: center; padding: 20px 0; }
          .content { background: #f9f9f9; padding: 30px; border-radius: 8px; }
          .button { display: inline-block; padding: 12px 30px; background: #28a745; color: white; text-decoration: none; border-radius: 5px; margin: 20px 0; }
          .features { margin: 20px 0; }
          .feature { padding: 10px 0; border-bottom: 1px solid #eee; }
          .footer { text-align: center; padding: 20px 0; color: #666; font-size: 12px; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>Welcome to Readera, ${username}!</h1>
          </div>
          <div class="content">
            <p>Congratulations! Your account has been successfully created and verified. You're all set to start your reading journey.</p>
            <a href="${frontendUrl}" class="button">Start Reading</a>
            <div class="features">
              <h3>What you can do with Readera:</h3>
              <div class="feature">
                <strong>📚 Upload and read</strong> EPUB and PDF files
              </div>
              <div class="feature">
                <strong>🔖 Create bookmarks</strong> and highlights
              </div>
              <div class="feature">
                <strong>📊 Track progress</strong> across your reading sessions
              </div>
              <div class="feature">
                <strong>🔍 Search</strong> through your content
              </div>
              <div class="feature">
                <strong>📱 Read anywhere</strong> with responsive design
              </div>
            </div>
            <p>Need help getting started? Visit our <a href="${frontendUrl}/help">Help Center</a> or contact our support team.</p>
          </div>
          <div class="footer">
            <p>&copy; ${new Date().getFullYear()} Readera. All rights reserved.</p>
          </div>
        </div>
      </body>
      </html>
    `

    const text = `
Welcome to Readera, ${username}!

Congratulations! Your account has been successfully created and verified. You're all set to start your reading journey.

Start reading now: ${frontendUrl}

What you can do with Readera:
- Upload and read EPUB and PDF files
- Create bookmarks and highlights
- Track progress across your reading sessions
- Search through your content
- Read anywhere with responsive design

Need help getting started? Visit our Help Center or contact our support team.

Best regards,
The Readera Team
    `

    return { subject, html, text }
  }

  async sendEmailVerification(email: string, username: string, token: string): Promise<void> {
    const template = this.generateEmailVerificationTemplate(username, token)
    await this.sendEmail(email, template)
  }

  async sendPasswordReset(email: string, username: string, token: string): Promise<void> {
    const template = this.generatePasswordResetTemplate(username, token)
    await this.sendEmail(email, template)
  }

  async sendPasswordResetConfirmation(email: string, username: string): Promise<void> {
    const template = this.generatePasswordResetConfirmationTemplate(username)
    await this.sendEmail(email, template)
  }

  async sendWelcomeEmail(email: string, username: string): Promise<void> {
    const template = this.generateWelcomeTemplate(username)
    await this.sendEmail(email, template)
  }
}

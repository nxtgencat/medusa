import type { Logger, NotificationTypes } from "@medusajs/framework/types"
import {
  AbstractNotificationProviderService,
  MedusaError,
} from "@medusajs/framework/utils"
import nodemailer, { type Transporter } from "nodemailer"

export type SmtpOptions = {
  host: string
  port: number
  /** `true` for implicit TLS on 465; false upgrades via STARTTLS on 587. */
  secure: boolean
  user: string
  pass: string
  from: string
  /** Shown as the envelope sender when Gmail rewrites the From header. */
  replyTo?: string
}

type InjectedDependencies = {
  logger: Logger
}

/**
 * Email over SMTP.
 *
 * Gmail is the current transport but nothing here is Gmail-specific: pointing
 * the options at Resend, Postmark, SES or a local mail catcher is a
 * configuration change, which is why the provider takes plain SMTP settings
 * rather than an API key.
 *
 * The provider only renders and sends. Deciding *what* to send belongs to the
 * subscribers, so swapping the transport never touches the emails themselves.
 */
class SmtpNotificationService extends AbstractNotificationProviderService {
  static identifier = "notification-smtp"

  protected readonly logger_: Logger
  protected readonly options_: SmtpOptions
  protected readonly transporter_: Transporter

  constructor(container: InjectedDependencies, options: SmtpOptions) {
    super()

    this.logger_ = container.logger
    this.options_ = options
    this.transporter_ = nodemailer.createTransport({
      host: options.host,
      port: options.port,
      secure: options.secure,
      // A local mail catcher and some relays accept unauthenticated mail, so
      // credentials are only used when both are present.
      ...(options.user && options.pass
        ? { auth: { user: options.user, pass: options.pass } }
        : {}),
      // Gmail rejects a connection that never upgrades, and a hung socket
      // would hold up the event subscriber that triggered the email.
      requireTLS: !options.secure && options.host !== "localhost",
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 20_000,
    })
  }

  static validateOptions(options: Record<string, unknown>): void {
    for (const key of ["host", "port", "from"] as const) {
      if (!options[key]) {
        throw new MedusaError(
          MedusaError.Types.INVALID_DATA,
          `SMTP notification provider is missing "${key}". Set it in medusa-config.ts from the environment.`
        )
      }
    }
  }

  /**
   * Sends one email. `content` is built by the caller (a subscriber) so the
   * rendered subject/html/text live next to the template that produced them.
   */
  async send(
    notification: NotificationTypes.ProviderSendNotificationDTO
  ): Promise<NotificationTypes.ProviderSendNotificationResultsDTO> {
    if (!notification?.to) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "Cannot send an email without a recipient."
      )
    }

    const content = notification.content

    if (!content?.subject) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        `Email "${notification.template}" has no subject.`
      )
    }

    if (!content.html && !content.text) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        `Email "${notification.template}" has no body.`
      )
    }

    const from = notification.from?.trim() || this.options_.from

    try {
      const info = await this.transporter_.sendMail({
        from,
        to: notification.to,
        subject: content.subject,
        html: content.html,
        // Some clients show this instead of the HTML; always send it when it
        // exists rather than letting the client guess from the markup.
        text: content.text,
        ...(this.options_.replyTo ? { replyTo: this.options_.replyTo } : {}),
        ...(notification.attachments?.length
          ? {
              attachments: notification.attachments.map((attachment) => ({
                filename: attachment.filename,
                content: attachment.content,
                contentType: attachment.content_type,
              })),
            }
          : {}),
      })

      return { id: info.messageId }
    } catch (error) {
      // The notification module records the failure and re-throws. Subscribers
      // catch it so a mail problem never rolls back an order or a payment.
      throw new MedusaError(
        MedusaError.Types.UNEXPECTED_STATE,
        `Failed to send "${notification.template}" to ${notification.to}: ${
          (error as Error).message
        }`
      )
    }
  }
}

export default SmtpNotificationService

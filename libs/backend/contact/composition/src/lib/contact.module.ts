import {
  type DynamicModule,
  Inject,
  Logger,
  Module,
  type OnApplicationShutdown,
} from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { ScheduleModule } from '@nestjs/schedule';
import { PROBLEM_MAPPER, ProblemDetailsFilter } from '@vfortin/backend-http';
import { READINESS_CHECKS, type ReadinessCheck } from '@vfortin/backend-observability';
import { databaseReadinessCheck } from '@vfortin/backend-persistence';
import {
  AdminContactController,
  AdminContactReplyController,
  AdminMailController,
  CONTACT_HTTP_OPTIONS,
  ContactController,
  ContactJobs,
  contactProblemMapper,
} from '@vfortin/contact-adapters-in';
import {
  type ContactDatabaseHandle,
  DrizzleContactMessageRepository,
  DrizzleContactReplyRepository,
  DrizzleContactUnitOfWork,
  DrizzleMailTemplateRepository,
  DrizzleNotificationJobRepository,
  NodemailerMailSender,
  openContactDatabase,
  PostgresRateLimiter,
  RandomIdGenerator,
  ResendMailSender,
  SystemClock,
} from '@vfortin/contact-adapters-out';
import {
  ArchiveContactMessage,
  type Clock,
  CreateMailTemplate,
  DeleteContactMessage,
  DeleteMailTemplate,
  DeliverPendingNotifications,
  GetMailSettings,
  ListContactMessages,
  ListContactReplies,
  ListMailTemplates,
  MarkContactMessageRead,
  type MailSender,
  type MailSettings,
  PreviewMail,
  PurgeExpiredMessages,
  ReplyToContactMessage,
  RetryContactReply,
  ReviseMailTemplate,
  SendTestMail,
  SubmitContactMessage,
} from '@vfortin/contact-application';

/**
 * Constant CONTACT_DATABASE
 * @readonly
 *
 * @description
 * Injection token for the opened contact database handle.
 */
export const CONTACT_DATABASE: unique symbol = Symbol('CONTACT_DATABASE');

/**
 * Constant MAIL_SENDER
 * @readonly
 *
 * @description
 * Nest injection token for the configured outbound contact mail adapter.
 */
const MAIL_SENDER: unique symbol = Symbol('MAIL_SENDER');

/**
 * Constant CLOCK
 * @readonly
 *
 * @description
 * Nest injection token for the clock supplied to contact application use cases.
 */
const CLOCK: unique symbol = Symbol('CLOCK');

/**
 * Interface ContactMailAddresses
 * @interface ContactMailAddresses
 *
 * @description
 * Addresses of the mails, shown read-only in the administration.
 */
export interface ContactMailAddresses {
  // #region Properties
  /**
   * Property from
   * @readonly
   *
   * @description
   * Sender of every mail.
   *
   * @type {string}
   */
  readonly from: string;

  /**
   * Property replyTo
   * @readonly
   *
   * @description
   * Mailbox of the owner that receives the answers to the replies.
   *
   * @type {string}
   */
  readonly replyTo: string;

  /**
   * Property notifyTo
   * @readonly
   *
   * @description
   * Mailbox of the owner that receives the notifications and the test mails.
   *
   * @type {string}
   */
  readonly notifyTo: string;

  /**
   * Property siteUrl
   * @readonly
   *
   * @description
   * Public origin of the site, shown at the bottom of the mails.
   *
   * @type {string}
   */
  readonly siteUrl: string;
  // #endregion
}

/**
 * Type ContactMailOptions
 * @type ContactMailOptions
 *
 * @description
 * Addresses with the credential of the chosen transport.
 *
 * @type {ContactMailAddresses & ({ transport: 'smtp'; smtpUrl: string } | { transport: 'resend'; resendApiKey: string })}
 */
export type ContactMailOptions = ContactMailAddresses &
  (
    | { readonly transport: 'smtp'; readonly smtpUrl: string }
    | { readonly transport: 'resend'; readonly resendApiKey: string }
  );

/**
 * Function createMailSender
 *
 * @description
 * Builds the transport chosen by the configuration.
 * @param {ContactMailOptions} mail - Transport, credential and sender.
 * @returns {MailSender} Active transport.
 */
function createMailSender(mail: ContactMailOptions): MailSender {
  if (mail.transport === 'resend') {
    return new ResendMailSender({ apiKey: mail.resendApiKey, from: mail.from });
  }
  const logger: Logger = new Logger('MailSender');
  return new NodemailerMailSender({ url: mail.smtpUrl, from: mail.from }, (line): void =>
    logger.warn(line),
  );
}

/**
 * Interface ContactModuleOptions
 * @interface ContactModuleOptions
 *
 * @description
 * Runtime settings for contact persistence, notifications, privacy and background workers.
 */
export interface ContactModuleOptions {
  // #region Properties
  /**
   * Property databaseUrl
   * @readonly
   *
   * @description
   * Database connection URL or development PGlite location used to open contact persistence.
   *
   * @type {string}
   */
  readonly databaseUrl: string;

  /**
   * Property mail
   * @readonly
   *
   * @description
   * Transport, credential and addresses of the outgoing mails.
   *
   * @type {ContactMailOptions}
   */
  readonly mail: ContactMailOptions;

  /**
   * Property clientKeySecret
   * @readonly
   *
   * @description
   * Secret key used to derive origin fingerprints for contact rate limiting.
   *
   * @type {string}
   */
  readonly clientKeySecret: string;

  /**
   * Property workers
   * @readonly
   *
   * @description
   * Whether this module registers scheduled delivery and retention workers.
   *
   * @type {boolean}
   */
  readonly workers: boolean;

  /**
   * Property prepare
   * @readonly
   *
   * @description
   * Optional database preparation callback used by tests to apply migrations before serving requests.
   *
   * @type {((database: ContactDatabaseHandle) => Promise<void>) | undefined}
   */
  readonly prepare?: (database: ContactDatabaseHandle) => Promise<void>;

  /**
   * Property mailSender
   * @readonly
   *
   * @description
   * Optional mail adapter replacement used by tests instead of constructing Nodemailer.
   *
   * @type {MailSender | undefined}
   */
  readonly mailSender?: MailSender;

  /**
   * Property clock
   * @readonly
   *
   * @description
   * Optional clock replacement used by deterministic tests.
   *
   * @type {Clock | undefined}
   */
  readonly clock?: Clock;
  // #endregion
}

/**
 * Class ContactModule
 * @class ContactModule
 *
 * @description
 * Wires contact persistence, application use cases, public and admin controllers, optional workers and readiness checks.
 */
@Module({})
export class ContactModule implements OnApplicationShutdown {
  // #region Constructor
  /**
   * Constructor
   * @constructor
   *
   * @description
   * Retains the database handle so Nest shutdown can close it.
   * @param {ContactDatabaseHandle} database - Open contact database handle.
   */
  public constructor(@Inject(CONTACT_DATABASE) private readonly database: ContactDatabaseHandle) {}
  // #endregion

  // #region Methods
  /**
   * Method register
   * @method register
   * @static
   *
   * @description
   * Builds providers and controllers for the supplied database, mail and worker configuration.
   * Administration endpoints still require the platform admin-auth module in the host application.
   * @param {ContactModuleOptions} options - Runtime and test configuration for the contact context.
   * @returns {DynamicModule} Configured Nest dynamic module.
   */
  public static register(options: ContactModuleOptions): DynamicModule {
    const { transport, from, replyTo, notifyTo, siteUrl }: ContactMailOptions = options.mail;
    const settings: MailSettings = { transport, from, replyTo, notifyTo, siteUrl };
    return {
      module: ContactModule,
      imports: options.workers ? [ScheduleModule.forRoot()] : [],
      controllers: [
        ContactController,
        AdminContactController,
        AdminContactReplyController,
        AdminMailController,
      ],
      providers: [
        {
          provide: CONTACT_DATABASE,
          useFactory: async (): Promise<ContactDatabaseHandle> => {
            const database: ContactDatabaseHandle = await openContactDatabase(options.databaseUrl);
            await options.prepare?.(database);
            return database;
          },
        },
        {
          provide: MAIL_SENDER,
          useFactory: (): MailSender => options.mailSender ?? createMailSender(options.mail),
        },
        { provide: CLOCK, useFactory: (): Clock => options.clock ?? new SystemClock() },
        {
          provide: SubmitContactMessage,
          inject: [CONTACT_DATABASE, CLOCK],
          useFactory: (database: ContactDatabaseHandle, clock: Clock): SubmitContactMessage =>
            new SubmitContactMessage(
              new DrizzleContactUnitOfWork(database.db),
              new DrizzleMailTemplateRepository(database.db),
              new PostgresRateLimiter(database.db),
              clock,
              new RandomIdGenerator(),
              settings,
            ),
        },
        {
          provide: ReplyToContactMessage,
          inject: [CONTACT_DATABASE, CLOCK],
          useFactory: (database: ContactDatabaseHandle, clock: Clock): ReplyToContactMessage =>
            new ReplyToContactMessage(
              new DrizzleContactUnitOfWork(database.db),
              new PostgresRateLimiter(database.db),
              clock,
              new RandomIdGenerator(),
              settings,
            ),
        },
        {
          provide: ListContactReplies,
          inject: [CONTACT_DATABASE],
          useFactory: (database: ContactDatabaseHandle): ListContactReplies =>
            new ListContactReplies(
              new DrizzleContactMessageRepository(database.db),
              new DrizzleContactReplyRepository(database.db),
            ),
        },
        {
          provide: RetryContactReply,
          inject: [CONTACT_DATABASE, CLOCK],
          useFactory: (database: ContactDatabaseHandle, clock: Clock): RetryContactReply =>
            new RetryContactReply(
              new DrizzleContactReplyRepository(database.db),
              new DrizzleNotificationJobRepository(database.db),
              clock,
            ),
        },
        {
          provide: GetMailSettings,
          inject: [CONTACT_DATABASE],
          useFactory: (database: ContactDatabaseHandle): GetMailSettings =>
            new GetMailSettings(new DrizzleMailTemplateRepository(database.db), settings),
        },
        {
          provide: ListMailTemplates,
          inject: [CONTACT_DATABASE],
          useFactory: (database: ContactDatabaseHandle): ListMailTemplates =>
            new ListMailTemplates(new DrizzleMailTemplateRepository(database.db)),
        },
        {
          provide: CreateMailTemplate,
          inject: [CONTACT_DATABASE, CLOCK],
          useFactory: (database: ContactDatabaseHandle, clock: Clock): CreateMailTemplate =>
            new CreateMailTemplate(
              new DrizzleMailTemplateRepository(database.db),
              clock,
              new RandomIdGenerator(),
            ),
        },
        {
          provide: ReviseMailTemplate,
          inject: [CONTACT_DATABASE, CLOCK],
          useFactory: (database: ContactDatabaseHandle, clock: Clock): ReviseMailTemplate =>
            new ReviseMailTemplate(new DrizzleMailTemplateRepository(database.db), clock),
        },
        {
          provide: DeleteMailTemplate,
          inject: [CONTACT_DATABASE],
          useFactory: (database: ContactDatabaseHandle): DeleteMailTemplate =>
            new DeleteMailTemplate(new DrizzleMailTemplateRepository(database.db)),
        },
        { provide: PreviewMail, useFactory: (): PreviewMail => new PreviewMail(settings) },
        {
          provide: SendTestMail,
          inject: [PreviewMail, MAIL_SENDER, CONTACT_DATABASE, CLOCK],
          useFactory: (
            preview: PreviewMail,
            mailer: MailSender,
            database: ContactDatabaseHandle,
            clock: Clock,
          ): SendTestMail =>
            new SendTestMail(
              preview,
              mailer,
              new PostgresRateLimiter(database.db),
              clock,
              new RandomIdGenerator(),
              settings,
            ),
        },
        {
          provide: DeliverPendingNotifications,
          inject: [CONTACT_DATABASE, MAIL_SENDER, CLOCK],
          useFactory: (
            database: ContactDatabaseHandle,
            mailer: MailSender,
            clock: Clock,
          ): DeliverPendingNotifications =>
            new DeliverPendingNotifications(
              new DrizzleNotificationJobRepository(database.db),
              mailer,
              clock,
              settings,
            ),
        },
        {
          provide: PurgeExpiredMessages,
          inject: [CONTACT_DATABASE, CLOCK],
          useFactory: (database: ContactDatabaseHandle, clock: Clock): PurgeExpiredMessages =>
            new PurgeExpiredMessages(
              new DrizzleContactMessageRepository(database.db),
              new PostgresRateLimiter(database.db),
              clock,
            ),
        },
        ...[
          ListContactMessages,
          MarkContactMessageRead,
          ArchiveContactMessage,
          DeleteContactMessage,
        ].map((useCase) => ({
          provide: useCase,
          inject: [CONTACT_DATABASE],
          useFactory: (
            database: ContactDatabaseHandle,
          ):
            | ListContactMessages
            | MarkContactMessageRead
            | ArchiveContactMessage
            | DeleteContactMessage => new useCase(new DrizzleContactMessageRepository(database.db)),
        })),
        {
          provide: CONTACT_HTTP_OPTIONS,
          useValue: { clientKeySecret: options.clientKeySecret },
        },
        {
          provide: READINESS_CHECKS,
          inject: [CONTACT_DATABASE],
          useFactory: (database: ContactDatabaseHandle): ReadinessCheck[] => [
            databaseReadinessCheck(database),
          ],
        },
        ...(options.workers ? [ContactJobs] : []),
        { provide: PROBLEM_MAPPER, useValue: contactProblemMapper },
        { provide: APP_FILTER, useClass: ProblemDetailsFilter },
      ],
      exports: [READINESS_CHECKS, DeliverPendingNotifications, PurgeExpiredMessages],
    };
  }

  /**
   * Method onApplicationShutdown
   * @method onApplicationShutdown
   *
   * @description
   * Closes the database handle when Nest shuts down the application.
   * @returns {Promise<void>} Completion after the connection is closed.
   */
  public async onApplicationShutdown(): Promise<void> {
    await this.database.close();
  }
  // #endregion
}

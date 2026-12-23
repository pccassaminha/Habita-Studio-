import { relations } from 'drizzle-orm';
import { boolean, integer, pgTable, serial, text, timestamp } from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  displayName: text('display_name').notNull().default(''),
  phone: text('phone').notNull().default(''),
  authProvider: text('auth_provider').notNull().default('google'),
  passwordHash: text('password_hash').notNull().default(''),
  role: text('role').notNull().default('user'),
  approvalStatus: text('approval_status').notNull().default('pendente'),
  selectedPaymentMethod: text('selected_payment_method').notNull().default(''),
  paymentConfirmedAt: timestamp('payment_confirmed_at'),
  paymentReference: text('payment_reference').notNull().default(''),
  interiorAccessStatus: text('interior_access_status').notNull().default('bloqueado'),
  interiorPaymentMethod: text('interior_payment_method').notNull().default(''),
  interiorPaymentConfirmedAt: timestamp('interior_payment_confirmed_at'),
  driveFolderId: text('drive_folder_id').notNull().default(''),
  pwaInstalled: boolean('pwa_installed').notNull().default(false),
  pwaPlatform: text('pwa_platform').notNull().default('desconhecido'),
  pwaInstalledAt: timestamp('pwa_installed_at'),
  pwaLastSeenAt: timestamp('pwa_last_seen_at'),
  pwaNotificationsEnabled: boolean('pwa_notifications_enabled').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const projects = pgTable('projects', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  title: text('title').notNull(),
  projectType: text('project_type').notNull().default('residencial'),
  driveFileId: text('drive_file_id').notNull().default(''),
  driveWebViewLink: text('drive_web_view_link').notNull().default(''),
  summary: text('summary').notNull().default(''),
  payloadJson: text('payload_json').notNull().default('{}'),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const waitlistSignups = pgTable('waitlist_signups', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  roastPreference: text('roast_preference').notNull().default('torra_media'),
  grindType: text('grind_type').notNull().default('graos_inteiros'),
  frequency: text('frequency').notNull().default('quinzenal'),
  neighborhood: text('neighborhood').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow(),
});

export const paymentSettings = pgTable('payment_settings', {
  id: serial('id').primaryKey(),
  planPriceKz: integer('plan_price_kz').notNull().default(4900),
  interiorPriceKz: integer('interior_price_kz').notNull().default(1600),
  interiorMaxUploadKb: integer('interior_max_upload_kb').notNull().default(1024),
  interiorStorageQuotaMb: integer('interior_storage_quota_mb').notNull().default(3),
  interiorRetentionDays: integer('interior_retention_days').notNull().default(30),
  interiorMonthlyGenLimit: integer('interior_monthly_gen_limit').notNull().default(20),
  iban: text('iban').notNull().default('AO06 0040 0000 4829 1034 1015 8'),
  ibanHolder: text('iban_holder').notNull().default('Habita Studio Angola, Lda'),
  bankName: text('bank_name').notNull().default('Banco BAI'),
  multicaixaExpressNumber: text('multicaixa_express_number').notNull().default('923 000 410'),
  referenceEntityCode: text('reference_entity_code').notNull().default('00348'),
  referenceEntityName: text('reference_entity_name').notNull().default('HABITA STUDIO TECNOLOGIA LDA'),
  referenceNumber: text('reference_number').notNull().default('840 192 305'),
  whatsappSupportNumber: text('whatsapp_support_number').notNull().default('+244 923 000 410'),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const billingEntries = pgTable('billing_entries', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  amountKz: integer('amount_kz').notNull(),
  paymentMethod: text('payment_method').notNull().default('multicaixa_express'),
  source: text('source').notNull().default('aprovacao_manual'),
  notes: text('notes').notNull().default(''),
  paidAt: timestamp('paid_at').defaultNow().notNull(),
  createdAt: timestamp('created_at').defaultNow(),
});

export const appInstallEvents = pgTable('app_install_events', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  eventType: text('event_type').notNull(),
  platform: text('platform').notNull().default('desconhecido'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const interiorRenders = pgTable('interior_renders', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  roomName: text('room_name').notNull().default('Ambiente'),
  dimensionsLabel: text('dimensions_label').notNull().default(''),
  styleLabel: text('style_label').notNull().default('Moderno Quente'),
  paletteLabel: text('palette_label').notNull().default('Areia & Terracota'),
  aspectRatio: text('aspect_ratio').notNull().default('16:9'),
  editNote: text('edit_note').notNull().default(''),
  mimeType: text('mime_type').notNull().default('image/webp'),
  imageDataUrl: text('image_data_url').notNull(),
  sizeBytes: integer('size_bytes').notNull().default(0),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  expiresAt: timestamp('expires_at').notNull(),
});

export const interiorGenerationLogs = pgTable('interior_generation_logs', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  roomName: text('room_name').notNull().default('Ambiente'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const usersRelations = relations(users, ({ many }) => ({
  projects: many(projects),
  billingEntries: many(billingEntries),
  appInstallEvents: many(appInstallEvents),
  interiorRenders: many(interiorRenders),
  interiorGenerationLogs: many(interiorGenerationLogs),
}));

export const projectsRelations = relations(projects, ({ one }) => ({
  owner: one(users, {
    fields: [projects.userId],
    references: [users.id],
  }),
}));

export const billingEntriesRelations = relations(billingEntries, ({ one }) => ({
  user: one(users, {
    fields: [billingEntries.userId],
    references: [users.id],
  }),
}));

export const appInstallEventsRelations = relations(appInstallEvents, ({ one }) => ({
  user: one(users, {
    fields: [appInstallEvents.userId],
    references: [users.id],
  }),
}));

export const interiorRendersRelations = relations(interiorRenders, ({ one }) => ({
  user: one(users, {
    fields: [interiorRenders.userId],
    references: [users.id],
  }),
}));

export const interiorGenerationLogsRelations = relations(interiorGenerationLogs, ({ one }) => ({
  user: one(users, {
    fields: [interiorGenerationLogs.userId],
    references: [users.id],
  }),
}));

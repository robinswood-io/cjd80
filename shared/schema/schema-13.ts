// @rbw-module komuno:shared/schema/schema-13
// @rbw-role Sous-module partitionné du schéma Drizzle & Zod (lot 13/13).
// @rbw-bounds Ré-exporté par shared/schema.ts ; zéro dépendance circulaire.
// @rbw-memory project:komuno
import { sql, relations } from "drizzle-orm";
import { pgTable, text, varchar, timestamp, integer, boolean, unique, index } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";
import { toolCategories } from "./schema-12";

// ===================================
// Tools - Outils du dirigeant
// ===================================
export const tools = pgTable("tools", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  categoryId: varchar("category_id").references(() => toolCategories.id, { onDelete: "set null" }),
  name: text("name").notNull(),
  description: text("description"),
  logoUrl: text("logo_url"), // URL du logo/image de l'outil
  price: text("price"), // Prix (texte pour gérer "Gratuit", "À partir de 10€/mois", etc.)
  link: text("link"), // Lien externe vers l'outil
  tags: text("tags").array(), // Tags pour le filtrage
  isFeatured: boolean("is_featured").default(false).notNull(), // Mise en avant
  isActive: boolean("is_active").default(true).notNull(),
  order: integer("order").default(0).notNull(), // Ordre d'affichage dans la catégorie
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
  createdBy: text("created_by"), // Email de l'admin qui a créé
}, (table) => ({
  categoryIdx: index("tools_category_idx").on(table.categoryId),
  featuredIdx: index("tools_featured_idx").on(table.isFeatured),
  activeIdx: index("tools_active_idx").on(table.isActive),
  orderIdx: index("tools_order_idx").on(table.order),
}));
// Relations pour toolCategories
export const toolCategoriesRelations = relations(toolCategories, ({ many }) => ({
  tools: many(tools),
}));
// Relations pour tools
export const toolsRelations = relations(tools, ({ one }) => ({
  category: one(toolCategories, {
    fields: [tools.categoryId],
    references: [toolCategories.id],
  }),
}));
// Schémas Zod pour validation
export const insertToolCategorySchema = createInsertSchema(toolCategories).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
}).extend({
  name: z.string().min(2, "Le nom doit contenir au moins 2 caractères").max(100),
  description: z.string().max(500).optional(),
  icon: z.string().max(50).optional(),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/, "Couleur invalide").optional(),
  order: z.number().int().min(0).optional(),
  isActive: z.boolean().optional(),
});
export const updateToolCategorySchema = insertToolCategorySchema.partial();
export const insertToolSchema = createInsertSchema(tools).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
}).extend({
  name: z.string().min(2, "Le nom doit contenir au moins 2 caractères").max(200),
  description: z.string().max(1000).optional(),
  categoryId: z.string().uuid().optional().nullable(),
  logoUrl: z.string().url().optional().nullable(),
  price: z.string().max(100).optional().nullable(),
  link: z.string().url().optional().nullable(),
  tags: z.array(z.string().max(50)).max(10).optional(),
  isFeatured: z.boolean().optional(),
  isActive: z.boolean().optional(),
  order: z.number().int().min(0).optional(),
  createdBy: z.string().email().optional(),
});
export const updateToolSchema = insertToolSchema.partial();
// Types inférés
export type ToolCategory = typeof toolCategories.$inferSelect;
export type InsertToolCategory = z.infer<typeof insertToolCategorySchema>;
export type UpdateToolCategory = z.infer<typeof updateToolCategorySchema>;
export type Tool = typeof tools.$inferSelect;
export type InsertTool = z.infer<typeof insertToolSchema>;
export type UpdateTool = z.infer<typeof updateToolSchema>;
// Type avec catégorie jointe
export type ToolWithCategory = Tool & {
  category: ToolCategory | null;
};
// ===================================
// System Status / Health Check Types
// ===================================
// Note: These are runtime/operational types, not persistent database tables

export const statusCheckSchema = z.object({
  name: z.string(),
  status: z.enum(['healthy', 'warning', 'unhealthy', 'unknown']),
  message: z.string(),
  responseTime: z.number().optional(),
  details: z.record(z.string(), z.unknown()).optional(),
  error: z.string().optional(),
});
export type StatusCheck = z.infer<typeof statusCheckSchema>;
export const statusResponseSchema = z.object({
  timestamp: z.string(),
  uptime: z.number(),
  environment: z.string(),
  overallStatus: z.enum(['healthy', 'warning', 'unhealthy', 'error']),
  checks: z.object({
    application: statusCheckSchema.optional(),
    database: statusCheckSchema.optional(),
    databasePool: statusCheckSchema.optional(),
    memory: statusCheckSchema.optional(),
    email: statusCheckSchema.optional(),
    pushNotifications: statusCheckSchema.optional(),
    minio: statusCheckSchema.optional(),
  }),
});
export type StatusResponse = z.infer<typeof statusResponseSchema>;
// Frontend error logging schema
export const frontendErrorSchema = z.object({
  message: z.string().min(1).max(1000),
  stack: z.string().optional(),
  componentStack: z.string().optional(),
  url: z.string().url().max(500),
  userAgent: z.string().max(500),
  timestamp: z.string().datetime()
});
// ============================================================
// RÉSEAU - Connexions entre membres et mécènes
// ============================================================

export const networkConnections = pgTable("network_connections", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  ownerEmail: text("owner_email").notNull(),
  ownerType: text("owner_type").notNull(), // 'member' | 'patron'
  connectedEmail: text("connected_email").notNull(),
  connectedType: text("connected_type").notNull(), // 'member' | 'patron'
  createdAt: timestamp("created_at").defaultNow().notNull(),
  createdBy: text("created_by"),
}, (table) => ({
  ownerEmailIdx: index("network_connections_owner_email_idx").on(table.ownerEmail),
  connectedEmailIdx: index("network_connections_connected_email_idx").on(table.connectedEmail),
  uniqueConnection: unique("network_connections_unique").on(table.ownerEmail, table.connectedEmail),
}));
export const insertNetworkConnectionSchema = z.object({
  ownerEmail: z.string().email(),
  ownerType: z.enum(['member', 'patron']),
  connectedEmail: z.string().email(),
  connectedType: z.enum(['member', 'patron']),
  createdBy: z.string().email().optional(),
});
export type NetworkConnection = typeof networkConnections.$inferSelect;
export type InsertNetworkConnection = z.infer<typeof insertNetworkConnectionSchema>;

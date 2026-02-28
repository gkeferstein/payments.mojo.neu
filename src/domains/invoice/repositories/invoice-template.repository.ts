/**
 * Invoice Template Repository
 * Data access layer for invoice_templates table
 */

import { db } from '../../../infrastructure/database';
import { createId } from '../../../utils/id';
import {
  InvoiceTemplate,
  InvoiceTemplateType,
  CreateInvoiceTemplateInput,
  UpdateInvoiceTemplateInput,
} from '../models';

export class InvoiceTemplateRepository {
  private readonly tableName = 'invoice_templates';

  /**
   * Find template by ID
   */
  async findById(id: string): Promise<InvoiceTemplate | null> {
    const template = await db(this.tableName).where({ id }).first();
    if (!template) {
      return null;
    }
    return this.mapToTemplate(template);
  }

  /**
   * Find template by name
   */
  async findByName(name: string): Promise<InvoiceTemplate | null> {
    const template = await db(this.tableName).where({ name }).first();
    if (!template) {
      return null;
    }
    return this.mapToTemplate(template);
  }

  /**
   * Find default template for type
   */
  async findDefault(type: InvoiceTemplateType): Promise<InvoiceTemplate | null> {
    const template = await db(this.tableName).where({ type, is_default: true }).first();
    if (!template) {
      return null;
    }
    return this.mapToTemplate(template);
  }

  /**
   * Find all templates, optionally filtered by type
   */
  async findAll(type?: InvoiceTemplateType): Promise<InvoiceTemplate[]> {
    let query = db(this.tableName);
    if (type) {
      query = query.where({ type });
    }
    const templates = await query.orderBy('created_at', 'desc');
    return templates.map((t) => this.mapToTemplate(t));
  }

  /**
   * Create a new template
   */
  async create(input: CreateInvoiceTemplateInput): Promise<InvoiceTemplate> {
    // If this is set as default, unset other defaults of same type
    if (input.is_default) {
      await db(this.tableName)
        .where({ type: input.type || InvoiceTemplateType.STANDARD })
        .update({ is_default: false });
    }

    // KISS: CUID statt UUID - konsistent mit auth.mojo
    const [template] = await db(this.tableName)
      .insert({
        id: createId(), // KISS: CUID wird im Code generiert (konsistent mit anderen Tabellen)
        tenant_id: (input as any).tenant_id || null, // Optional - kann global sein
        name: input.name,
        description: input.description,
        html_content: input.html_content,
        is_default: input.is_default || false,
        type: input.type || InvoiceTemplateType.STANDARD,
        metadata: input.metadata ? JSON.stringify(input.metadata) : '{}',
      })
      .returning('*');

    return this.mapToTemplate(template);
  }

  /**
   * Update template
   */
  async update(id: string, input: UpdateInvoiceTemplateInput): Promise<InvoiceTemplate | null> {
    // If setting as default, unset other defaults of same type
    if (input.is_default) {
      const currentTemplate = await this.findById(id);
      if (currentTemplate) {
        await db(this.tableName)
          .where({ type: input.type || currentTemplate.type })
          .whereNot({ id })
          .update({ is_default: false });
      }
    }

    const updateData: any = {
      updated_at: new Date(),
    };

    if (input.name !== undefined) updateData.name = input.name;
    if (input.description !== undefined) updateData.description = input.description;
    if (input.html_content !== undefined) updateData.html_content = input.html_content;
    if (input.is_default !== undefined) updateData.is_default = input.is_default;
    if (input.type !== undefined) updateData.type = input.type;
    if (input.metadata !== undefined) updateData.metadata = JSON.stringify(input.metadata);

    const [template] = await db(this.tableName).where({ id }).update(updateData).returning('*');

    if (!template) {
      return null;
    }

    return this.mapToTemplate(template);
  }

  /**
   * Delete template
   */
  async delete(id: string): Promise<boolean> {
    const deleted = await db(this.tableName).where({ id }).delete();
    return deleted > 0;
  }

  /**
   * Map database row to InvoiceTemplate interface
   */
  private mapToTemplate(row: any): InvoiceTemplate {
    return {
      id: row.id,
      name: row.name,
      description: row.description,
      html_content: row.html_content,
      is_default: row.is_default,
      type: row.type as InvoiceTemplateType,
      metadata: typeof row.metadata === 'string' ? JSON.parse(row.metadata) : row.metadata,
      created_at: new Date(row.created_at),
      updated_at: new Date(row.updated_at),
    };
  }
}

export const invoiceTemplateRepository = new InvoiceTemplateRepository();

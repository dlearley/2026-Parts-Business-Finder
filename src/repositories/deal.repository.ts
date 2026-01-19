import pool from'../database/connection';
import { Deal, DealFilters, DealStage, DealActivity, DealHistory, CreateDealRequest, UpdateDealRequest } from'../types/deal.types';

export class DealRepository {
 async createDeal(dealData: CreateDealRequest, userId: string): Promise<Deal> {
   const client = await pool.connect();
   
   try {
     await client.query('BEGIN');
     
     // Get default stage (Qualification - stage_order 2)
     const stageResult = await client.query(
       `SELECT stage_id FROM deal_stages WHERE stage_order = 2 AND is_active = true`
     );
     
     const defaultStageId = stageResult.rows[0].stage_id;
     
     const query = `
       INSERT INTO deals (
         lead_id, account_id, primary_contact_id, primary_owner_id,
         title, description, amount_quoted, amount_estimated,
         probability, current_stage, expected_close_date, deal_type,
         created_by
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
       RETURNING *
     `;
     
     const values = [
       dealData.lead_id || null,
       dealData.account_id || null,
       dealData.primary_contact_id || null,
       dealData.primary_owner_id || userId,
       dealData.title,
       dealData.description || null,
       dealData.amount_quoted || null,
       dealData.amount_estimated || null,
       25, // Default probability for Qualification stage
       defaultStageId,
       dealData.expected_close_date || null,
       dealData.deal_type || null,
       userId
     ];
     
     const result = await client.query(query, values);
     
     // Log creation in history
     await client.query(
       `INSERT INTO deal_history (deal_id, field_changed, new_value, changed_by)
        VALUES ($1, 'created', 'Deal created', $2)`,
       [result.rows[0].deal_id, userId]
     );
     
     await client.query('COMMIT');
     return result.rows[0];
   } catch (error) {
     await client.query('ROLLBACK');
     throw error;
   } finally {
     client.release();
   }
 }

 async getDealById(dealId: string): Promise<Deal | null> {
   const query = `
     SELECT d.*, ds.stage_name, ds.probability_default as stage_probability,
            u.first_name as owner_first_name, u.last_name as owner_last_name
     FROM deals d
     LEFT JOIN deal_stages ds ON d.current_stage = ds.stage_id
     LEFT JOIN users u ON d.primary_owner_id = u.user_id
     WHERE d.deal_id = $1
   `;
   
   const result = await pool.query(query, [dealId]);
   return result.rows[0] || null;
 }

 async getDeals(filters: DealFilters = {}): Promise<Deal[]> {
   const conditions: string[] = ['d.status != $1'];
   const values: any[] = ['deleted'];
   let paramCount = 1;

   if (filters.stage) {
     paramCount++;
     conditions.push(`d.current_stage = $${paramCount}`);
     values.push(filters.stage);
   }

   if (filters.owner) {
     paramCount++;
     conditions.push(`d.primary_owner_id = $${paramCount}`);
     values.push(filters.owner);
   }

   if (filters.status) {
     paramCount++;
     conditions.push(`d.status = $${paramCount}`);
     values.push(filters.status);
   }

   if (filters.min_amount) {
     paramCount++;
     conditions.push(`d.amount_quoted >= $${paramCount}`);
     values.push(filters.min_amount);
   }

   if (filters.max_amount) {
     paramCount++;
     conditions.push(`d.amount_quoted <= $${paramCount}`);
     values.push(filters.max_amount);
   }

   if (filters.expected_close_start) {
     paramCount++;
     conditions.push(`d.expected_close_date >= $${paramCount}`);
     values.push(filters.expected_close_start);
   }

   if (filters.expected_close_end) {
     paramCount++;
     conditions.push(`d.expected_close_date <= $${paramCount}`);
     values.push(filters.expected_close_end);
   }

   const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
   
   const query = `
     SELECT d.*, ds.stage_name, ds.probability_default as stage_probability,
            u.first_name as owner_first_name, u.last_name as owner_last_name
     FROM deals d
     LEFT JOIN deal_stages ds ON d.current_stage = ds.stage_id
     LEFT JOIN users u ON d.primary_owner_id = u.user_id
     ${whereClause}
     ORDER BY d.created_at DESC
     LIMIT $${paramCount + 1} OFFSET $${paramCount + 2}
   `;
   
   values.push(filters.limit || 50);
   values.push(filters.offset || 0);

   const result = await pool.query(query, values);
   return result.rows;
 }

 async updateDeal(dealId: string, updateData: UpdateDealRequest, userId: string): Promise<Deal> {
   const client = await pool.connect();
   
   try {
     await client.query('BEGIN');
     
     // Get current deal data for history
     const currentDeal = await client.query(
       'SELECT * FROM deals WHERE deal_id = $1',
       [dealId]
     );
     
     if (currentDeal.rows.length === 0) {
       throw new Error('Deal not found');
     }
     
     const current = currentDeal.rows[0];
     const fields: string[] = [];
     const values: any[] = [];
     let paramCount = 0;
     
     // Track changes for history
     const changes: Array<{field: string, old: any, new: any}> = [];
     
     if (updateData.title !== undefined) {
       paramCount++;
       fields.push(`title = $${paramCount}`);
       values.push(updateData.title);
       if (current.title !== updateData.title) {
         changes.push({field: 'title', old: current.title, new: updateData.title});
       }
     }
     
     if (updateData.description !== undefined) {
       paramCount++;
       fields.push(`description = $${paramCount}`);
       values.push(updateData.description);
       if (current.description !== updateData.description) {
         changes.push({field: 'description', old: current.description, new: updateData.description});
       }
     }
     
     if (updateData.amount_quoted !== undefined) {
       paramCount++;
       fields.push(`amount_quoted = $${paramCount}`);
       values.push(updateData.amount_quoted);
       if (current.amount_quoted !== updateData.amount_quoted) {
         changes.push({field: 'amount_quoted', old: current.amount_quoted, new: updateData.amount_quoted});
       }
     }
     
     if (updateData.probability !== undefined) {
       paramCount++;
       fields.push(`probability = $${paramCount}`);
       values.push(updateData.probability);
       if (current.probability !== updateData.probability) {
         changes.push({field: 'probability', old: current.probability, new: updateData.probability});
       }
     }
     
     if (updateData.current_stage !== undefined) {
       paramCount++;
       fields.push("current_stage = $" + paramCount);
       values.push(updateData.current_stage);
       if (current.current_stage !== updateData.current_stage) {
         // Get stage names for better history
         const [oldStage, newStage] = await Promise.all([
           client.query('SELECT stage_name FROM deal_stages WHERE stage_id = $1', [current.current_stage]),
           client.query('SELECT stage_name FROM deal_stages WHERE stage_id = $1', [updateData.current_stage])
         ]);
         
         changes.push({
           field: 'stage', 
           old: oldStage.rows[0]?.stage_name || current.current_stage, 
           new: newStage.rows[0]?.stage_name || updateData.current_stage
         });
       }
     }
     
     if (fields.length === 0) {
       throw new Error('No valid fields to update');
     }
     
     paramCount++;
     fields.push(`updated_at = $${paramCount}`);
     values.push(new Date());
     
     paramCount++;
     fields.push(`updated_by = $${paramCount}`);
     values.push(userId);
     
     const query = `
       UPDATE deals 
       SET ${fields.join(', ')}
       WHERE deal_id = $${paramCount + 1}
       RETURNING *
     `;
     values.push(dealId);
     
     const result = await client.query(query, values);
     
     // Log changes in history
     for (const change of changes) {
       await client.query(
         `INSERT INTO deal_history (deal_id, field_changed, old_value, new_value, changed_by)
          VALUES ($1, $2, $3, $4, $5)`,
         [dealId, change.field, change.old, change.new, userId]
       );
     }
     
     await client.query('COMMIT');
     return result.rows[0];
   } catch (error) {
     await client.query('ROLLBACK');
     throw error;
   } finally {
     client.release();
   }
 }

 async deleteDeal(dealId: string, userId: string): Promise<void> {
   const client = await pool.connect();
   
   try {
     await client.query('BEGIN');
     
     // Soft delete
     await client.query(
       `UPDATE deals SET status = 'deleted', updated_at = $1, updated_by = $2 WHERE deal_id = $3`,
       [new Date(), userId, dealId]
     );
     
     // Log deletion
     await client.query(
       `INSERT INTO deal_history (deal_id, field_changed, new_value, changed_by)
        VALUES ($1, 'status', 'deleted', $2)`,
       [dealId, userId]
     );
     
     await client.query('COMMIT');
   } catch (error) {
     await client.query('ROLLBACK');
     throw error;
   } finally {
     client.release();
   }
 }

 async getDealHistory(dealId: string): Promise<DealHistory[]> {
   const query = `
     SELECT h.*, u.first_name, u.last_name
     FROM deal_history h
     LEFT JOIN users u ON h.changed_by = u.user_id
     WHERE h.deal_id = $1
     ORDER BY h.changed_at DESC
   `;
   
   const result = await pool.query(query, [dealId]);
   return result.rows;
 }

 async createActivity(activityData: any, dealId: string, userId: string): Promise<DealActivity> {
   const query = `
     INSERT INTO deal_activities (
       deal_id, activity_type, title, description, notes, user_id,
       activity_date, duration_minutes, is_completed, due_date, created_by
     ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
     RETURNing *
   `;
   
   const values = [
     dealId,
     activityData.activity_type,
     activityData.title,
     activityData.description || null,
     activityData.notes || null,
     activityData.user_id || userId,
     activityData.activity_date,
     activityData.duration_minutes || null,
     activityData.activity_type === 'task' ? false : true,
     activityData.due_date || null,
     userId
   ];
   
   const result = await pool.query(query, values);
   return result.rows[0];
 }

 async getDealActivities(dealId: string): Promise<DealActivity[]> {
   const query = `
     SELECT a.*, u.first_name, u.last_name
     FROM deal_activities a
     LEFT JOIN users u ON a.user_id = u.user_id
     WHERE a.deal_id = $1
     ORDER BY a.activity_date DESC
   `;
   
   const result = await pool.query(query, [dealId]);
   return result.rows;
 }
}
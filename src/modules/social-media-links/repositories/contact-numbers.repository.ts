// src/modules/social-media-links/repositories/contact-numbers.repository.ts

import { Executor, runQuery } from '../../../config/database';
import { ContactNumbers, UpsertContactNumbersInput } from '../types/contact-numbers.types';

const COLUMNS = `
  id, whatsapp_number, whatsapp_enabled, call_number, call_enabled,
  toll_free_number, toll_free_label, toll_free_enabled,
  updated_by, created_at, updated_at
`;

interface NumbersRow {
  id: string;
  whatsapp_number: string;
  whatsapp_enabled: boolean;
  call_number: string;
  call_enabled: boolean;
  toll_free_number: string;
  toll_free_label: string;
  toll_free_enabled: boolean;
  updated_by: string | null;
  created_at: Date;
  updated_at: Date;
}

const toNumbers = (row: NumbersRow): ContactNumbers => ({
  id: row.id,
  whatsappNumber: row.whatsapp_number,
  whatsappEnabled: row.whatsapp_enabled,
  callNumber: row.call_number,
  callEnabled: row.call_enabled,
  tollFreeNumber: row.toll_free_number,
  tollFreeLabel: row.toll_free_label,
  tollFreeEnabled: row.toll_free_enabled,
  updatedBy: row.updated_by,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

export const find = async (executor?: Executor): Promise<ContactNumbers | null> => {
  const result = await runQuery<NumbersRow>(
    executor,
    `SELECT ${COLUMNS} FROM site_contact_numbers LIMIT 1`,
    [],
  );
  return result.rows[0] ? toNumbers(result.rows[0]) : null;
};

/** Conflicts on `singleton`, which is what keeps the table at one row. */
export const upsert = async (
  input: UpsertContactNumbersInput,
  updatedBy: string | null,
  executor?: Executor,
): Promise<ContactNumbers> => {
  const result = await runQuery<NumbersRow>(
    executor,
    `INSERT INTO site_contact_numbers
       (singleton, whatsapp_number, whatsapp_enabled, call_number, call_enabled,
        toll_free_number, toll_free_label, toll_free_enabled, updated_by)
     VALUES (TRUE, $1, $2, $3, $4, $5, $6, $7, $8)
     ON CONFLICT (singleton) DO UPDATE
        SET whatsapp_number = EXCLUDED.whatsapp_number,
            whatsapp_enabled = EXCLUDED.whatsapp_enabled,
            call_number = EXCLUDED.call_number,
            call_enabled = EXCLUDED.call_enabled,
            toll_free_number = EXCLUDED.toll_free_number,
            toll_free_label = EXCLUDED.toll_free_label,
            toll_free_enabled = EXCLUDED.toll_free_enabled,
            updated_by = EXCLUDED.updated_by
     RETURNING ${COLUMNS}`,
    [
      input.whatsappNumber,
      input.whatsappEnabled,
      input.callNumber,
      input.callEnabled,
      input.tollFreeNumber,
      input.tollFreeLabel,
      input.tollFreeEnabled,
      updatedBy,
    ],
  );
  return toNumbers(result.rows[0]);
};

import { createSupabaseClient } from './supabase/client';
import { encryptDiary, decryptDiary } from './diaryCrypto';
import { fetchCollectionRecord, upsertCollectionRecord } from './apiClient';

function diaryId(userId, dateKey) { return `${userId}::${dateKey}`; }

export async function loadDiary(dateKey, userId, pin, profile, token) {
  if (!userId) return '';
  let record;
  if (token) {
    const supabase = createSupabaseClient(token);
    const { data, error } = await supabase.from('diaries').select('*').eq('id', diaryId(userId, dateKey)).maybeSingle();
    if (error) throw error;
    record = data;
  } else {
    record = await fetchCollectionRecord('diaries', [diaryId(userId, dateKey)], token);
  }
  return record ? decryptDiary(record, pin, profile) : '';
}

export async function saveDiary(dateKey, text, userId, pin, profile, token) {
  if (!userId) return;
  const id = diaryId(userId, dateKey);
  const encrypted = await encryptDiary(text, pin, profile);
  const record = { id, user_id: userId, dateKey, ...encrypted, updated_at: new Date().toISOString() };
  if (token) {
    const supabase = createSupabaseClient(token);
    const { error } = await supabase.from('diaries').upsert([record], { onConflict: 'id' });
    if (error) throw error;
  } else {
    await upsertCollectionRecord('diaries', [id], record, token);
  }
}

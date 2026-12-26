// Re-evaluate each message independently. Corrections require an open draft.
export function wantsDraft(message: string, hasDraft: boolean) {
  const text = message
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ")
    .replace(/^(?:coach|bro)[, ]+/, "")
    .replace(/^(?:tolong|please|mohon|bantu) /, "");
  const question =
    /[?？]|\b(?:berapa|gimana|bagaimana|apakah|kenapa|kapan|haruskah)\b/;
  const declined = /\b(?:jangan|batal|ga|gak|nggak|enggak|tidak|tak)\b/;
  if (question.test(text) || declined.test(text)) return false;

  const create =
    /^(?:cat[ae]t(?:in|kan)?|(?:buat|bikin)(?:kan|in)? draft?|(?:masuk(?:in|kan)|tambah(?:in|kan)?) (?:ke )?(?:jurnal|draft?))\b/;
  const edit = /^(?:koreksi|(?:ubah|ganti|edit|revisi) draft?)\b/;
  const command = create.exec(text) ?? (hasDraft ? edit.exec(text) : null);
  if (!command) return false;
  const detail = text.slice(command[0].length).replace(/^[ ,:.-]+/, "");
  return (
    /[a-z0-9]/.test(detail) &&
    !/^(?:kalau|kalo|jika|bila|apa|itu apa|atau)\b/.test(detail)
  );
}

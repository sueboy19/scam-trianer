export const categories = [
  { id: 'sms_call', label: '簡訊與電話', icon: '📞', description: '陌生來電、假客服、釣魚簡訊', tone: 'coral' },
  { id: 'crypto_emerging', label: '投資與新興詐騙', icon: '◈', description: '虛擬貨幣、假投資群組、AI 深偽', tone: 'violet' },
  { id: 'social_media', label: '社群與通訊', icon: '💬', description: '帳號盜用、假抽獎、社群廣告', tone: 'teal' },
] as const;

export function categoryMeta(id: string) {
  return categories.find((category) => category.id === id);
}

export function difficultyLabel(level: number) {
  return ['入門', '進階', '挑戰'][level - 1] ?? `難度 ${level}`;
}

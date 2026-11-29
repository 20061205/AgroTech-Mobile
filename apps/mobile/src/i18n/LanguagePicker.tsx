import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useLanguage } from './LanguageProvider';
import { languageOptions, languages, type Language } from './locale';

export function LanguagePicker() {
  const { language, setLanguage, t } = useLanguage();
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  async function select(value: Language) {
    setSaving(true);
    setFailed(false);
    try {
      await setLanguage(value);
    } catch {
      setFailed(true);
    } finally {
      setSaving(false);
    }
  }

  return <View style={styles.container}>
    <Text style={styles.label}>{t('Language')}</Text>
    <View style={styles.options} accessibilityRole="radiogroup" accessibilityLabel={t('Language')}>
      {languageOptions.map(value => <Pressable
        key={value}
        accessibilityRole="radio"
        accessibilityState={{ checked: language === value, disabled: saving }}
        disabled={saving}
        onPress={() => void select(value)}
        style={[styles.option, language === value && styles.selected]}
      >
        <Text style={[styles.label, language === value && styles.selectedText]}>{languages[value]}</Text>
      </Pressable>)}
    </View>
    {failed && <Text accessibilityRole="alert" style={styles.label}>{t('Could not save your language preference.')}</Text>}
  </View>;
}

const styles = StyleSheet.create({
  container: { gap: 6, marginBottom: 12 },
  label: { color: '#195e46', fontWeight: '700', textAlign: 'center' },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  option: { flexGrow: 1, minHeight: 44, justifyContent: 'center', paddingHorizontal: 10, backgroundColor: '#e1eee2', borderRadius: 10 },
  selected: { backgroundColor: '#195e46' },
  selectedText: { color: '#fff' },
});

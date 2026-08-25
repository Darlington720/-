export const SUPPORTED_LANGUAGES = [
  { name: "English", code: "en" },
  { name: "Luganda", code: "lg" },
  { name: "Runyankole", code: "nyn" },
  { name: "Ateso", code: "teo" },
  { name: "Acholi", code: "ach" },
  { name: "Lusoga", code: "xog" },
  { name: "Swahili", code: "sw" },
] as const;

export type LanguageName = (typeof SUPPORTED_LANGUAGES)[number]["name"];
export type LanguageCode = (typeof SUPPORTED_LANGUAGES)[number]["code"];

export function languageCodeFromName(name: string): LanguageCode {
  return SUPPORTED_LANGUAGES.find(language => language.name === name)?.code ?? "en";
}

export function languageNameFromCode(code: string): LanguageName {
  return SUPPORTED_LANGUAGES.find(language => language.code === code)?.name ?? "English";
}

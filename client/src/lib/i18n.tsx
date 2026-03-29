import { createContext, useContext, useState, useCallback } from "react";

export type Lang = "en" | "de";

type Translations = typeof en;

const en = {
  // Nav
  nav_dashboard: "Dashboard",
  nav_meals: "Meals",
  nav_exercise: "Exercise",
  nav_profile: "Profile",

  // Common
  today: "Today",
  add: "Add",
  save: "Save",
  delete: "Delete",
  cancel: "Cancel",
  change: "Change",
  loading: "Loading...",
  no_items_logged: "No items logged",
  per_100g: "(per 100g)",
  kcal: "kcal",
  min: "min",
  food_item_added: "Food item added",
  exercise_added: "Exercise added",
  profile_saved: "Profile saved",
  error: "Error",
  search_failed: "Search failed",
  could_not_find: "Could not find nutrition data",

  // Dashboard
  daily_overview: "Daily Overview",
  calories_in: "Calories In",
  exercise_burn: "Exercise Burn",
  bmr_label: "BMR",
  net_calories: "Net Calories",
  calorie_budget: "Calorie Budget",
  remaining: "Remaining",
  macronutrients: "Macronutrients",
  protein: "Protein",
  carbs: "Carbs",
  fat: "Fat",
  meals: "Meals",
  exercises: "Exercises",
  items_count: (n: number) => n === 0 ? "No items logged" : `${n} item${n > 1 ? "s" : ""}`,

  // Meal Log
  meal_log: "Meal Log",
  add_food: "Add Food",
  add_food_item: "Add Food Item",
  meal: "Meal",
  breakfast: "Breakfast",
  lunch: "Lunch",
  dinner: "Dinner",
  snack: "Snack",
  quick_add: "Quick Add",
  search_and_weigh: "Search & Weigh",
  manual: "Manual",
  quick_add_desc: "Search and add a product with its standard per-100g values.",
  search_weigh_desc: "Search a product, enter the weight, and see adjusted nutrition.",
  manual_desc: "Enter all nutrition information yourself.",
  search_placeholder: "Search food (e.g. banana, chicken breast)...",
  no_results_for: (q: string) => `No results found for "${q}"`,
  try_different: "Try a different search term or use manual entry",
  weight_grams: "Weight (grams)",
  food_name: "Food Name",
  food_name_placeholder: "e.g. Grilled Chicken",
  calories_kcal: "Calories (kcal)",
  serving_size: "Serving Size",
  protein_g: "Protein (g)",
  carbs_g: "Carbs (g)",
  fat_g: "Fat (g)",
  add_food_item_btn: "Add Food Item",

  // Exercise
  exercise_page: "Exercise",
  add_exercise: "Add Exercise",
  total_burned_today: "Total Burned Today",
  activities: "Activities",
  no_exercises: "No exercises logged",
  no_exercises_hint: "Add manually or import from Apple Health",
  import_apple_health: "Import Apple Health",
  apple_health_imported: "Apple Health imported",
  apple_health_desc: (imported: number, dates: number) => `${imported} exercise records from ${dates} days`,
  import_failed: "Import failed",
  exercise_type: "Exercise Type",
  exercise_type_placeholder: "e.g. Running, Cycling, Swimming",
  duration_min: "Duration (min)",
  calories_burned: "Calories Burned",

  // Profile
  profile_bmr: "Profile & BMR",
  basal_metabolic_rate: "Basal Metabolic Rate",
  total_daily_energy: "Total Daily Energy",
  kcal_day: "kcal/day",
  mifflin_equation: "Mifflin-St Jeor equation",
  bmr_x_activity: "BMR x activity multiplier",
  personal_data: "Personal Data",
  age: "Age",
  gender: "Gender",
  male: "Male",
  female: "Female",
  weight_kg: "Weight (kg)",
  height_cm: "Height (cm)",
  activity_level: "Activity Level",
  calorie_target: "Calorie Target",
  calorie_target_placeholder: "e.g. 2000",
  calorie_target_hint: "Leave empty to use TDEE as your daily goal.",
  calorie_target_label: "Target",
  custom_target: "Custom target",
  over_target: "over target",
  sedentary: "Sedentary (little or no exercise)",
  light: "Light (exercise 1-3 days/week)",
  moderate: "Moderate (exercise 3-5 days/week)",
  active: "Active (exercise 6-7 days/week)",
  very_active: "Very Active (hard exercise daily)",
  save_profile: "Save Profile",
  about_bmr: "About BMR Calculation",
  bmr_info: "Your Basal Metabolic Rate (BMR) is calculated using the Mifflin-St Jeor equation, which is considered the most accurate for estimating resting energy expenditure. The Total Daily Energy Expenditure (TDEE) multiplies your BMR by an activity factor to estimate how many calories you burn in a typical day including physical activity.",
  bmr_formula_male: "Male: BMR = 10 x weight(kg) + 6.25 x height(cm) - 5 x age - 5",
  bmr_formula_female: "Female: BMR = 10 x weight(kg) + 6.25 x height(cm) - 5 x age - 161",

  // Language
  language: "Language",
};

const de: Translations = {
  // Nav
  nav_dashboard: "Übersicht",
  nav_meals: "Mahlzeiten",
  nav_exercise: "Training",
  nav_profile: "Profil",

  // Common
  today: "Heute",
  add: "Hinzufügen",
  save: "Speichern",
  delete: "Löschen",
  cancel: "Abbrechen",
  change: "Ändern",
  loading: "Laden...",
  no_items_logged: "Keine Einträge",
  per_100g: "(pro 100g)",
  kcal: "kcal",
  min: "Min",
  food_item_added: "Lebensmittel hinzugefügt",
  exercise_added: "Training hinzugefügt",
  profile_saved: "Profil gespeichert",
  error: "Fehler",
  search_failed: "Suche fehlgeschlagen",
  could_not_find: "Keine Nährwertdaten gefunden",

  // Dashboard
  daily_overview: "Tagesübersicht",
  calories_in: "Kalorien aufgenommen",
  exercise_burn: "Training verbrannt",
  bmr_label: "Grundumsatz",
  net_calories: "Netto-Kalorien",
  calorie_budget: "Kalorien-Budget",
  remaining: "Verbleibend",
  macronutrients: "Makronährstoffe",
  protein: "Eiweiss",
  carbs: "Kohlenhydrate",
  fat: "Fett",
  meals: "Mahlzeiten",
  exercises: "Aktivitäten",
  items_count: (n: number) => n === 0 ? "Keine Einträge" : `${n} Eintrag${n > 1 ? "e" : ""}`,

  // Meal Log
  meal_log: "Mahlzeiten",
  add_food: "Essen hinzufügen",
  add_food_item: "Lebensmittel hinzufügen",
  meal: "Mahlzeit",
  breakfast: "Frühstück",
  lunch: "Mittagessen",
  dinner: "Abendessen",
  snack: "Snack",
  quick_add: "Schnell hinzufügen",
  search_and_weigh: "Suchen & Wiegen",
  manual: "Manuell",
  quick_add_desc: "Produkt suchen und mit Standard-Nährwerten pro 100g hinzufügen.",
  search_weigh_desc: "Produkt suchen, Gewicht eingeben und angepasste Nährwerte sehen.",
  manual_desc: "Alle Nährwertinformationen selbst eingeben.",
  search_placeholder: "Lebensmittel suchen (z.B. Banane, Poulet)...",
  no_results_for: (q: string) => `Keine Ergebnisse für „${q}"`,
  try_different: "Versuche einen anderen Suchbegriff oder nutze die manuelle Eingabe",
  weight_grams: "Gewicht (Gramm)",
  food_name: "Lebensmittel",
  food_name_placeholder: "z.B. Poulet, Reis",
  calories_kcal: "Kalorien (kcal)",
  serving_size: "Portionsgrösse",
  protein_g: "Eiweiss (g)",
  carbs_g: "Kohlenhydrate (g)",
  fat_g: "Fett (g)",
  add_food_item_btn: "Lebensmittel hinzufügen",

  // Exercise
  exercise_page: "Training",
  add_exercise: "Training hinzufügen",
  total_burned_today: "Heute verbrannt",
  activities: "Aktivitäten",
  no_exercises: "Keine Trainings erfasst",
  no_exercises_hint: "Manuell hinzufügen oder aus Apple Health importieren",
  import_apple_health: "Apple Health Import",
  apple_health_imported: "Apple Health importiert",
  apple_health_desc: (imported: number, dates: number) => `${imported} Trainingseinträge von ${dates} Tagen`,
  import_failed: "Import fehlgeschlagen",
  exercise_type: "Trainingsart",
  exercise_type_placeholder: "z.B. Laufen, Radfahren, Schwimmen",
  duration_min: "Dauer (Min)",
  calories_burned: "Verbrannte Kalorien",

  // Profile
  profile_bmr: "Profil & Grundumsatz",
  basal_metabolic_rate: "Grundumsatz (BMR)",
  total_daily_energy: "Tagesenergiebedarf",
  kcal_day: "kcal/Tag",
  mifflin_equation: "Mifflin-St Jeor Gleichung",
  bmr_x_activity: "BMR x Aktivitätsfaktor",
  personal_data: "Persönliche Daten",
  age: "Alter",
  gender: "Geschlecht",
  male: "Männlich",
  female: "Weiblich",
  weight_kg: "Gewicht (kg)",
  height_cm: "Grösse (cm)",
  activity_level: "Aktivitätslevel",
  calorie_target: "Kalorienziel",
  calorie_target_placeholder: "z.B. 2000",
  calorie_target_hint: "Leer lassen, um den TDEE als Tagesziel zu verwenden.",
  calorie_target_label: "Ziel",
  custom_target: "Eigenes Ziel",
  over_target: "über Ziel",
  sedentary: "Sitzend (wenig oder kein Sport)",
  light: "Leicht (Sport 1-3 Tage/Woche)",
  moderate: "Moderat (Sport 3-5 Tage/Woche)",
  active: "Aktiv (Sport 6-7 Tage/Woche)",
  very_active: "Sehr Aktiv (tägliches intensives Training)",
  save_profile: "Profil speichern",
  about_bmr: "Über die BMR-Berechnung",
  bmr_info: "Dein Grundumsatz (BMR) wird mit der Mifflin-St Jeor Gleichung berechnet, die als genaueste Methode zur Schätzung des Ruheenergieverbrauchs gilt. Der Gesamtenergiebedarf (TDEE) multipliziert deinen BMR mit einem Aktivitätsfaktor, um den täglichen Kalorienverbrauch inklusive körperlicher Aktivität zu schätzen.",
  bmr_formula_male: "Mann: BMR = 10 x Gewicht(kg) + 6.25 x Grösse(cm) - 5 x Alter - 5",
  bmr_formula_female: "Frau: BMR = 10 x Gewicht(kg) + 6.25 x Grösse(cm) - 5 x Alter - 161",

  // Language
  language: "Sprache",
};

const translations: Record<Lang, Translations> = { en, de };

type I18nContext = {
  lang: Lang;
  setLang: (lang: Lang) => void;
  t: Translations;
};

const I18nContext = createContext<I18nContext>({
  lang: "en",
  setLang: () => {},
  t: en,
});

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>(() => {
    // Detect browser language, default to English
    const browserLang = navigator.language.toLowerCase();
    return browserLang.startsWith("de") ? "de" : "en";
  });

  const setLang = useCallback((newLang: Lang) => {
    setLangState(newLang);
  }, []);

  return (
    <I18nContext.Provider value={{ lang, setLang, t: translations[lang] }}>
      {children}
    </I18nContext.Provider>
  );
}

export function useI18n() {
  return useContext(I18nContext);
}

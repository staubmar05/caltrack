import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { insertFoodItemSchema, insertExerciseSchema, insertUserProfileSchema } from "@shared/schema";
import multer from "multer";
import { parseString } from "xml2js";
import { promisify } from "util";

const parseXml = promisify(parseString);
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 100 * 1024 * 1024 } });

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {

  // ============ PROFILE / BMR ============

  app.get("/api/profile", async (_req, res) => {
    const profile = await storage.getProfile();
    if (!profile) {
      return res.json(null);
    }
    // Calculate BMR using Mifflin-St Jeor
    const bmr = calculateBMR(profile);
    const tdee = calculateTDEE(bmr, profile.activityLevel);
    return res.json({ ...profile, bmr, tdee });
  });

  app.post("/api/profile", async (req, res) => {
    const parsed = insertUserProfileSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.message });
    }
    const profile = await storage.upsertProfile(parsed.data);
    const bmr = calculateBMR(profile);
    const tdee = calculateTDEE(bmr, profile.activityLevel);
    return res.json({ ...profile, bmr, tdee });
  });

  // ============ FOOD ITEMS ============

  app.get("/api/food/:date", async (req, res) => {
    const items = await storage.getFoodItemsByDate(req.params.date);
    return res.json(items);
  });

  app.post("/api/food", async (req, res) => {
    const parsed = insertFoodItemSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.message });
    }
    const item = await storage.addFoodItem(parsed.data);
    return res.json(item);
  });

  app.delete("/api/food/:id", async (req, res) => {
    await storage.deleteFoodItem(Number(req.params.id));
    return res.json({ ok: true });
  });

  // ============ EXERCISES ============

  app.get("/api/exercises/:date", async (req, res) => {
    const exercises = await storage.getExercisesByDate(req.params.date);
    return res.json(exercises);
  });

  app.post("/api/exercises", async (req, res) => {
    const parsed = insertExerciseSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.message });
    }
    const exercise = await storage.addExercise(parsed.data);
    return res.json(exercise);
  });

  app.delete("/api/exercises/:id", async (req, res) => {
    await storage.deleteExercise(Number(req.params.id));
    return res.json({ ok: true });
  });

  // ============ NUTRITION SEARCH ============
  // Tries Open Food Facts first, falls back to built-in database

  app.get("/api/nutrition/search", async (req, res) => {
    const query = req.query.q as string;
    const lang = (req.query.lang as string) || "en";
    if (!query) {
      return res.status(400).json({ error: "Query parameter 'q' is required" });
    }

    // Try Open Food Facts with a timeout
    // Use lc parameter to request localized product names
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5000);
      const response = await fetch(
        `https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(query)}&search_simple=1&action=process&json=1&page_size=10&lc=${lang}`,
        { signal: controller.signal }
      );
      clearTimeout(timeout);
      const text = await response.text();
      // Check if response is valid JSON (API sometimes returns HTML error pages)
      if (!text.startsWith('{')) throw new Error('Invalid response');
      const data = JSON.parse(text) as any;
      const results = (data.products || [])
        .filter((p: any) => p.product_name && p.nutriments)
        .map((p: any) => {
          // Prefer localized product name (e.g. product_name_de for German)
          const localizedName = lang !== "en" ? p[`product_name_${lang}`] : null;
          return {
            name: localizedName || p.product_name,
            calories: Math.round(p.nutriments["energy-kcal_100g"] || p.nutriments["energy-kcal"] || 0),
            protein: Math.round((p.nutriments.proteins_100g || 0) * 10) / 10,
            carbs: Math.round((p.nutriments.carbohydrates_100g || 0) * 10) / 10,
            fat: Math.round((p.nutriments.fat_100g || 0) * 10) / 10,
            servingSize: "100g",
          };
        })
        .filter((r: any) => r.calories > 0);

      if (results.length > 0) {
        return res.json(results);
      }
    } catch (err) {
      // Fall through to built-in database
    }

    // Fallback: search built-in common foods database (all values per 100g)
    const q = query.toLowerCase();
    const matches = COMMON_FOODS.filter(f => {
      const nameToSearch = lang === "de" && f.name_de ? f.name_de.toLowerCase() : f.name.toLowerCase();
      return nameToSearch.includes(q) ||
        f.name.toLowerCase().includes(q) ||
        f.keywords.some(k => k.includes(q)) ||
        q.split(' ').every(word => nameToSearch.includes(word) || f.name.toLowerCase().includes(word) || f.keywords.some(k => k.includes(word)));
    });
    return res.json(matches.map(({ keywords, name_de, ...rest }) => ({
      ...rest,
      name: lang === "de" && name_de ? name_de : rest.name,
    })));
  });

  // ============ APPLE HEALTH IMPORT ============

  app.post("/api/apple-health/import", upload.single("file"), async (req, res) => {
    if (!req.file) {
      return res.status(400).json({ error: "No file uploaded" });
    }

    try {
      const xmlContent = req.file.buffer.toString("utf-8");
      const result = await parseXml(xmlContent) as any;
      const records = result?.HealthData?.Workout || [];

      const exerciseEntries: any[] = [];
      for (const workout of records) {
        const attrs = workout.$ || {};
        const type = attrs.workoutActivityType?.replace("HKWorkoutActivityType", "") || "Unknown";
        const startDate = attrs.startDate;
        const duration = parseFloat(attrs.duration) || 0;
        const calories = parseFloat(attrs.totalEnergyBurned) || 0;

        if (startDate && calories > 0) {
          const date = startDate.substring(0, 10); // YYYY-MM-DD
          exerciseEntries.push({
            date,
            type: formatWorkoutType(type),
            duration: Math.round(duration),
            caloriesBurned: Math.round(calories),
            source: "apple_health",
          });
        }
      }

      // Also check for ActiveEnergyBurned records
      const activeEnergyRecords = result?.HealthData?.Record || [];
      const dailyActiveCalories: Record<string, number> = {};

      for (const record of activeEnergyRecords) {
        const attrs = record.$ || {};
        if (attrs.type === "HKQuantityTypeIdentifierActiveEnergyBurned") {
          const date = attrs.startDate?.substring(0, 10);
          const value = parseFloat(attrs.value) || 0;
          if (date && value > 0) {
            dailyActiveCalories[date] = (dailyActiveCalories[date] || 0) + value;
          }
        }
      }

      // Add active energy as daily summaries if no workout data for that date
      const workoutDates = new Set(exerciseEntries.map(e => e.date));
      for (const [date, cals] of Object.entries(dailyActiveCalories)) {
        if (!workoutDates.has(date) && cals > 10) {
          exerciseEntries.push({
            date,
            type: "Active Calories",
            duration: null,
            caloriesBurned: Math.round(cals),
            source: "apple_health",
          });
        }
      }

      // Delete previous apple_health imports for those dates to avoid duplicates
      const uniqueDates = [...new Set(exerciseEntries.map(e => e.date))];
      for (const date of uniqueDates) {
        await storage.deleteExercisesByDateAndSource(date, "apple_health");
      }

      const imported = await storage.addExercises(exerciseEntries);
      return res.json({ imported: imported.length, dates: uniqueDates.length });
    } catch (err: any) {
      console.error("Apple Health import error:", err);
      return res.status(500).json({ error: "Failed to parse Apple Health export. Make sure it's a valid export.xml file." });
    }
  });

  // ============ DAILY SUMMARY ============

  app.get("/api/summary/:date", async (req, res) => {
    const date = req.params.date;
    const [foodList, exerciseList, profile] = await Promise.all([
      storage.getFoodItemsByDate(date),
      storage.getExercisesByDate(date),
      storage.getProfile(),
    ]);

    const totalCaloriesIn = foodList.reduce((sum, f) => sum + f.calories, 0);
    const totalProtein = foodList.reduce((sum, f) => sum + (f.protein || 0), 0);
    const totalCarbs = foodList.reduce((sum, f) => sum + (f.carbs || 0), 0);
    const totalFat = foodList.reduce((sum, f) => sum + (f.fat || 0), 0);
    const totalCaloriesBurned = exerciseList.reduce((sum, e) => sum + e.caloriesBurned, 0);

    let bmr = 0;
    let tdee = 0;
    if (profile) {
      bmr = calculateBMR(profile);
      tdee = calculateTDEE(bmr, profile.activityLevel);
    }

    const netCalories = totalCaloriesIn - totalCaloriesBurned - bmr;

    return res.json({
      date,
      caloriesIn: Math.round(totalCaloriesIn),
      caloriesBurned: Math.round(totalCaloriesBurned),
      bmr: Math.round(bmr),
      tdee: Math.round(tdee),
      calorieTarget: profile?.calorieTarget || null,
      netCalories: Math.round(netCalories),
      protein: Math.round(totalProtein),
      carbs: Math.round(totalCarbs),
      fat: Math.round(totalFat),
      meals: {
        breakfast: foodList.filter(f => f.mealType === "breakfast"),
        lunch: foodList.filter(f => f.mealType === "lunch"),
        dinner: foodList.filter(f => f.mealType === "dinner"),
        snack: foodList.filter(f => f.mealType === "snack"),
      },
      exercises: exerciseList,
    });
  });

  return httpServer;
}

// Mifflin-St Jeor Equation
function calculateBMR(profile: { age: number; weight: number; height: number; gender: string }): number {
  if (profile.gender === "male") {
    return 10 * profile.weight + 6.25 * profile.height - 5 * profile.age + 5;
  } else {
    return 10 * profile.weight + 6.25 * profile.height - 5 * profile.age - 161;
  }
}

function calculateTDEE(bmr: number, activityLevel: string): number {
  const multipliers: Record<string, number> = {
    sedentary: 1.2,
    light: 1.375,
    moderate: 1.55,
    active: 1.725,
    very_active: 1.9,
  };
  return bmr * (multipliers[activityLevel] || 1.2);
}

function formatWorkoutType(type: string): string {
  // Convert CamelCase to spaces
  return type.replace(/([A-Z])/g, " $1").trim();
}

// Built-in common foods database (nutritional values per 100g)
// Used as fallback when Open Food Facts API is unavailable
type CommonFood = { name: string; name_de: string; calories: number; protein: number; carbs: number; fat: number; servingSize: string; keywords: string[] };

const COMMON_FOODS: CommonFood[] = [
  // Proteins
  { name: "Chicken Breast (skinless, cooked)", name_de: "Pouletbrust (ohne Haut, gekocht)", calories: 165, protein: 31, carbs: 0, fat: 3.6, servingSize: "100g", keywords: ["chicken", "breast", "poultry", "hähnchen", "poulet", "pouletbrust"] },
  { name: "Chicken Thigh (skinless, cooked)", name_de: "Pouletschenkel (ohne Haut, gekocht)", calories: 209, protein: 26, carbs: 0, fat: 10.9, servingSize: "100g", keywords: ["chicken", "thigh", "poultry", "pouletschenkel"] },
  { name: "Turkey Breast (cooked)", name_de: "Truthahnbrust (gekocht)", calories: 135, protein: 30, carbs: 0, fat: 1, servingSize: "100g", keywords: ["turkey", "truthahn", "trutenbrust"] },
  { name: "Beef Steak (sirloin, cooked)", name_de: "Rindssteak (Huft, gekocht)", calories: 271, protein: 26, carbs: 0, fat: 18, servingSize: "100g", keywords: ["beef", "steak", "sirloin", "rind", "rindssteak"] },
  { name: "Beef (ground, lean, cooked)", name_de: "Rindshackfleisch (mager, gekocht)", calories: 250, protein: 26, carbs: 0, fat: 15, servingSize: "100g", keywords: ["beef", "ground", "mince", "hackfleisch", "rindshack"] },
  { name: "Pork Chop (cooked)", name_de: "Schweinekotelett (gekocht)", calories: 231, protein: 26, carbs: 0, fat: 13, servingSize: "100g", keywords: ["pork", "chop", "schwein", "kotelett"] },
  { name: "Pork Tenderloin (cooked)", name_de: "Schweinefilet (gekocht)", calories: 143, protein: 26, carbs: 0, fat: 3.5, servingSize: "100g", keywords: ["pork", "tenderloin", "filet", "schweinefilet"] },
  { name: "Salmon (cooked)", name_de: "Lachs (gekocht)", calories: 208, protein: 20, carbs: 0, fat: 13, servingSize: "100g", keywords: ["salmon", "fish", "lachs", "fisch"] },
  { name: "Tuna (canned in water)", name_de: "Thunfisch (in Wasser, Dose)", calories: 116, protein: 26, carbs: 0, fat: 0.8, servingSize: "100g", keywords: ["tuna", "thunfisch", "fish"] },
  { name: "Cod (cooked)", name_de: "Kabeljau (gekocht)", calories: 82, protein: 18, carbs: 0, fat: 0.7, servingSize: "100g", keywords: ["cod", "fish", "kabeljau", "dorsch"] },
  { name: "Shrimp (cooked)", name_de: "Crevetten (gekocht)", calories: 99, protein: 24, carbs: 0.2, fat: 0.3, servingSize: "100g", keywords: ["shrimp", "prawn", "garnelen", "crevetten"] },
  { name: "Tofu (firm)", name_de: "Tofu (fest)", calories: 76, protein: 8, carbs: 1.9, fat: 4.8, servingSize: "100g", keywords: ["tofu", "soy", "soja"] },
  { name: "Tempeh", name_de: "Tempeh", calories: 192, protein: 20, carbs: 7.6, fat: 11, servingSize: "100g", keywords: ["tempeh", "soy"] },
  { name: "Egg (whole, boiled)", name_de: "Ei (ganz, gekocht)", calories: 155, protein: 13, carbs: 1.1, fat: 11, servingSize: "100g", keywords: ["egg", "ei", "oeuf", "boiled"] },
  { name: "Egg White (cooked)", name_de: "Eiweiss (gekocht)", calories: 52, protein: 11, carbs: 0.7, fat: 0.2, servingSize: "100g", keywords: ["egg", "white", "eiweiss"] },

  // Dairy
  { name: "Whole Milk (3.5%)", name_de: "Vollmilch (3.5%)", calories: 64, protein: 3.3, carbs: 4.8, fat: 3.5, servingSize: "100g", keywords: ["milk", "milch", "lait", "whole", "vollmilch"] },
  { name: "Skimmed Milk", name_de: "Magermilch", calories: 34, protein: 3.4, carbs: 5, fat: 0.1, servingSize: "100g", keywords: ["milk", "skimmed", "magermilch"] },
  { name: "Greek Yogurt (plain)", name_de: "Griechischer Joghurt (natur)", calories: 97, protein: 9, carbs: 3.6, fat: 5, servingSize: "100g", keywords: ["yogurt", "greek", "joghurt", "griechisch"] },
  { name: "Natural Yogurt", name_de: "Naturjoghurt", calories: 61, protein: 3.5, carbs: 4.7, fat: 3.3, servingSize: "100g", keywords: ["yogurt", "natural", "joghurt", "nature", "naturjoghurt"] },
  { name: "Cottage Cheese", name_de: "Hüttenkäse", calories: 98, protein: 11, carbs: 3.4, fat: 4.3, servingSize: "100g", keywords: ["cottage", "cheese", "hüttenkäse", "quark"] },
  { name: "Mozzarella", name_de: "Mozzarella", calories: 280, protein: 28, carbs: 3.1, fat: 17, servingSize: "100g", keywords: ["mozzarella", "cheese", "käse"] },
  { name: "Cheddar Cheese", name_de: "Cheddar-Käse", calories: 403, protein: 25, carbs: 1.3, fat: 33, servingSize: "100g", keywords: ["cheddar", "cheese", "käse"] },
  { name: "Parmesan", name_de: "Parmesan", calories: 431, protein: 38, carbs: 4.1, fat: 29, servingSize: "100g", keywords: ["parmesan", "cheese", "käse", "parmigiano"] },
  { name: "Butter", name_de: "Butter", calories: 717, protein: 0.9, carbs: 0.1, fat: 81, servingSize: "100g", keywords: ["butter"] },
  { name: "Cream Cheese", name_de: "Frischkäse", calories: 342, protein: 6, carbs: 4, fat: 34, servingSize: "100g", keywords: ["cream", "cheese", "frischkäse", "philadelphia"] },

  // Grains & Carbs
  { name: "White Rice (cooked)", name_de: "Weisser Reis (gekocht)", calories: 130, protein: 2.7, carbs: 28, fat: 0.3, servingSize: "100g", keywords: ["rice", "white", "reis", "riz"] },
  { name: "Brown Rice (cooked)", name_de: "Vollkornreis (gekocht)", calories: 123, protein: 2.6, carbs: 26, fat: 1, servingSize: "100g", keywords: ["rice", "brown", "vollkorn", "vollkornreis"] },
  { name: "Pasta (cooked)", name_de: "Pasta (gekocht)", calories: 131, protein: 5, carbs: 25, fat: 1.1, servingSize: "100g", keywords: ["pasta", "spaghetti", "noodle", "nudel", "penne", "fusilli", "teigwaren"] },
  { name: "Whole Wheat Pasta (cooked)", name_de: "Vollkornpasta (gekocht)", calories: 124, protein: 5.3, carbs: 24, fat: 0.5, servingSize: "100g", keywords: ["pasta", "whole wheat", "vollkorn"] },
  { name: "Bread (white)", name_de: "Weissbrot", calories: 265, protein: 9, carbs: 49, fat: 3.2, servingSize: "100g", keywords: ["bread", "white", "brot", "weissbrot", "toast"] },
  { name: "Bread (whole wheat)", name_de: "Vollkornbrot", calories: 247, protein: 13, carbs: 41, fat: 3.4, servingSize: "100g", keywords: ["bread", "whole wheat", "vollkornbrot"] },
  { name: "Oats (rolled, dry)", name_de: "Haferflocken (trocken)", calories: 389, protein: 17, carbs: 66, fat: 6.9, servingSize: "100g", keywords: ["oats", "porridge", "haferflocken", "oatmeal"] },
  { name: "Potato (boiled)", name_de: "Kartoffel (gekocht)", calories: 87, protein: 1.9, carbs: 20, fat: 0.1, servingSize: "100g", keywords: ["potato", "kartoffel", "pomme de terre"] },
  { name: "Sweet Potato (baked)", name_de: "Süsskartoffel (gebacken)", calories: 90, protein: 2, carbs: 21, fat: 0.1, servingSize: "100g", keywords: ["sweet potato", "süsskartoffel", "batate"] },
  { name: "Quinoa (cooked)", name_de: "Quinoa (gekocht)", calories: 120, protein: 4.4, carbs: 21, fat: 1.9, servingSize: "100g", keywords: ["quinoa"] },
  { name: "Couscous (cooked)", name_de: "Couscous (gekocht)", calories: 112, protein: 3.8, carbs: 23, fat: 0.2, servingSize: "100g", keywords: ["couscous"] },

  // Fruits
  { name: "Banana", name_de: "Banane", calories: 89, protein: 1.1, carbs: 23, fat: 0.3, servingSize: "100g", keywords: ["banana", "banane"] },
  { name: "Apple", name_de: "Apfel", calories: 52, protein: 0.3, carbs: 14, fat: 0.2, servingSize: "100g", keywords: ["apple", "apfel", "pomme"] },
  { name: "Orange", name_de: "Orange", calories: 47, protein: 0.9, carbs: 12, fat: 0.1, servingSize: "100g", keywords: ["orange"] },
  { name: "Strawberries", name_de: "Erdbeeren", calories: 32, protein: 0.7, carbs: 7.7, fat: 0.3, servingSize: "100g", keywords: ["strawberry", "erdbeere", "fraise"] },
  { name: "Blueberries", name_de: "Heidelbeeren", calories: 57, protein: 0.7, carbs: 14, fat: 0.3, servingSize: "100g", keywords: ["blueberry", "heidelbeere", "myrtille"] },
  { name: "Grapes", name_de: "Trauben", calories: 69, protein: 0.7, carbs: 18, fat: 0.2, servingSize: "100g", keywords: ["grape", "traube", "raisin"] },
  { name: "Watermelon", name_de: "Wassermelone", calories: 30, protein: 0.6, carbs: 7.6, fat: 0.2, servingSize: "100g", keywords: ["watermelon", "wassermelone"] },
  { name: "Mango", name_de: "Mango", calories: 60, protein: 0.8, carbs: 15, fat: 0.4, servingSize: "100g", keywords: ["mango"] },
  { name: "Avocado", name_de: "Avocado", calories: 160, protein: 2, carbs: 8.5, fat: 15, servingSize: "100g", keywords: ["avocado"] },
  { name: "Pineapple", name_de: "Ananas", calories: 50, protein: 0.5, carbs: 13, fat: 0.1, servingSize: "100g", keywords: ["pineapple", "ananas"] },

  // Vegetables
  { name: "Broccoli (cooked)", name_de: "Brokkoli (gekocht)", calories: 35, protein: 2.4, carbs: 7.2, fat: 0.4, servingSize: "100g", keywords: ["broccoli", "brokkoli"] },
  { name: "Spinach (raw)", name_de: "Spinat (roh)", calories: 23, protein: 2.9, carbs: 3.6, fat: 0.4, servingSize: "100g", keywords: ["spinach", "spinat", "épinard"] },
  { name: "Carrot", name_de: "Rüebli", calories: 41, protein: 0.9, carbs: 10, fat: 0.2, servingSize: "100g", keywords: ["carrot", "karotte", "rüebli", "carotte"] },
  { name: "Tomato", name_de: "Tomate", calories: 18, protein: 0.9, carbs: 3.9, fat: 0.2, servingSize: "100g", keywords: ["tomato", "tomate"] },
  { name: "Cucumber", name_de: "Gurke", calories: 15, protein: 0.7, carbs: 3.6, fat: 0.1, servingSize: "100g", keywords: ["cucumber", "gurke", "concombre"] },
  { name: "Bell Pepper", name_de: "Peperoni", calories: 31, protein: 1, carbs: 6, fat: 0.3, servingSize: "100g", keywords: ["pepper", "bell", "paprika", "peperoni"] },
  { name: "Zucchini", name_de: "Zucchini", calories: 17, protein: 1.2, carbs: 3.1, fat: 0.3, servingSize: "100g", keywords: ["zucchini", "courgette"] },
  { name: "Onion", name_de: "Zwiebel", calories: 40, protein: 1.1, carbs: 9, fat: 0.1, servingSize: "100g", keywords: ["onion", "zwiebel", "oignon"] },
  { name: "Mushrooms", name_de: "Champignons", calories: 22, protein: 3.1, carbs: 3.3, fat: 0.3, servingSize: "100g", keywords: ["mushroom", "pilz", "champignon"] },
  { name: "Lettuce (iceberg)", name_de: "Eisbergsalat", calories: 14, protein: 0.9, carbs: 3, fat: 0.1, servingSize: "100g", keywords: ["lettuce", "salat", "iceberg", "salade", "eisbergsalat"] },
  { name: "Cauliflower", name_de: "Blumenkohl", calories: 25, protein: 1.9, carbs: 5, fat: 0.3, servingSize: "100g", keywords: ["cauliflower", "blumenkohl"] },
  { name: "Green Beans", name_de: "Grüne Bohnen", calories: 31, protein: 1.8, carbs: 7, fat: 0.1, servingSize: "100g", keywords: ["beans", "green", "bohnen", "haricot"] },
  { name: "Corn (sweet, cooked)", name_de: "Mais (süss, gekocht)", calories: 96, protein: 3.4, carbs: 21, fat: 1.5, servingSize: "100g", keywords: ["corn", "mais"] },
  { name: "Peas (green, cooked)", name_de: "Erbsen (grün, gekocht)", calories: 84, protein: 5.4, carbs: 16, fat: 0.4, servingSize: "100g", keywords: ["peas", "erbsen", "petits pois"] },

  // Legumes & Nuts
  { name: "Chickpeas (cooked)", name_de: "Kichererbsen (gekocht)", calories: 164, protein: 8.9, carbs: 27, fat: 2.6, servingSize: "100g", keywords: ["chickpea", "kichererbse", "pois chiche"] },
  { name: "Lentils (cooked)", name_de: "Linsen (gekocht)", calories: 116, protein: 9, carbs: 20, fat: 0.4, servingSize: "100g", keywords: ["lentil", "linsen", "lentille"] },
  { name: "Black Beans (cooked)", name_de: "Schwarze Bohnen (gekocht)", calories: 132, protein: 8.9, carbs: 24, fat: 0.5, servingSize: "100g", keywords: ["black beans", "bohnen"] },
  { name: "Almonds", name_de: "Mandeln", calories: 579, protein: 21, carbs: 22, fat: 50, servingSize: "100g", keywords: ["almond", "mandel", "amande"] },
  { name: "Walnuts", name_de: "Baumnüsse", calories: 654, protein: 15, carbs: 14, fat: 65, servingSize: "100g", keywords: ["walnut", "walnuss", "noix", "baumnüsse"] },
  { name: "Peanuts", name_de: "Erdnüsse", calories: 567, protein: 26, carbs: 16, fat: 49, servingSize: "100g", keywords: ["peanut", "erdnuss", "cacahuète"] },
  { name: "Peanut Butter", name_de: "Erdnussbutter", calories: 588, protein: 25, carbs: 20, fat: 50, servingSize: "100g", keywords: ["peanut butter", "erdnussbutter"] },
  { name: "Cashews", name_de: "Cashewnüsse", calories: 553, protein: 18, carbs: 30, fat: 44, servingSize: "100g", keywords: ["cashew", "cashewnüsse"] },

  // Fats & Oils
  { name: "Olive Oil", name_de: "Olivenöl", calories: 884, protein: 0, carbs: 0, fat: 100, servingSize: "100g", keywords: ["olive", "oil", "olivenöl"] },
  { name: "Coconut Oil", name_de: "Kokosöl", calories: 862, protein: 0, carbs: 0, fat: 100, servingSize: "100g", keywords: ["coconut", "oil", "kokosöl"] },

  // Snacks & Sweets
  { name: "Dark Chocolate (70%)", name_de: "Dunkle Schokolade (70%)", calories: 598, protein: 7.8, carbs: 46, fat: 43, servingSize: "100g", keywords: ["chocolate", "dark", "schokolade", "chocolat", "dunkel"] },
  { name: "Milk Chocolate", name_de: "Milchschokolade", calories: 535, protein: 7.6, carbs: 59, fat: 30, servingSize: "100g", keywords: ["chocolate", "milk", "schokolade", "milch", "milchschokolade"] },
  { name: "Honey", name_de: "Honig", calories: 304, protein: 0.3, carbs: 82, fat: 0, servingSize: "100g", keywords: ["honey", "honig", "miel"] },
  { name: "Granola", name_de: "Müsli", calories: 471, protein: 10, carbs: 64, fat: 20, servingSize: "100g", keywords: ["granola", "müsli", "muesli", "cereal"] },
  { name: "Protein Bar (average)", name_de: "Proteinriegel (Durchschnitt)", calories: 350, protein: 20, carbs: 38, fat: 12, servingSize: "100g", keywords: ["protein bar", "riegel", "proteinriegel"] },

  // Beverages & Other
  { name: "Orange Juice", name_de: "Orangensaft", calories: 45, protein: 0.7, carbs: 10, fat: 0.2, servingSize: "100g", keywords: ["orange juice", "orangensaft", "jus"] },
  { name: "Apple Juice", name_de: "Apfelsaft", calories: 46, protein: 0.1, carbs: 11, fat: 0.1, servingSize: "100g", keywords: ["apple juice", "apfelsaft"] },
  { name: "Coca-Cola", name_de: "Coca-Cola", calories: 42, protein: 0, carbs: 11, fat: 0, servingSize: "100g", keywords: ["cola", "coca", "soda", "coke"] },
  { name: "Beer (regular)", name_de: "Bier", calories: 43, protein: 0.5, carbs: 3.6, fat: 0, servingSize: "100g", keywords: ["beer", "bier", "bière"] },
  { name: "White Wine", name_de: "Weisswein", calories: 82, protein: 0.1, carbs: 2.6, fat: 0, servingSize: "100g", keywords: ["wine", "white", "wein", "weisswein", "vin"] },
  { name: "Red Wine", name_de: "Rotwein", calories: 85, protein: 0.1, carbs: 2.6, fat: 0, servingSize: "100g", keywords: ["wine", "red", "wein", "rotwein", "vin"] },
  { name: "Hummus", name_de: "Hummus", calories: 166, protein: 8, carbs: 14, fat: 10, servingSize: "100g", keywords: ["hummus"] },
  { name: "Cream (heavy, 35%)", name_de: "Rahm (Vollrahm, 35%)", calories: 340, protein: 2, carbs: 3, fat: 36, servingSize: "100g", keywords: ["cream", "rahm", "sahne", "crème", "vollrahm"] },
  { name: "Whey Protein Powder", name_de: "Whey Proteinpulver", calories: 400, protein: 80, carbs: 10, fat: 5, servingSize: "100g", keywords: ["protein", "whey", "powder", "shake", "pulver", "proteinpulver"] },
];

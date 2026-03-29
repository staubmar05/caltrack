import { sqliteTable, text, integer, real } from "drizzle-orm/sqlite-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// User profile for BMR calculation
export const userProfile = sqliteTable("user_profile", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  age: integer("age").notNull(),
  weight: real("weight").notNull(), // kg
  height: real("height").notNull(), // cm
  gender: text("gender").notNull(), // male | female
  activityLevel: text("activity_level").notNull(), // sedentary | light | moderate | active | very_active
  calorieTarget: integer("calorie_target"), // custom daily calorie goal (nullable — uses TDEE when null)
});

export const insertUserProfileSchema = createInsertSchema(userProfile).omit({ id: true });
export type InsertUserProfile = z.infer<typeof insertUserProfileSchema>;
export type UserProfile = typeof userProfile.$inferSelect;

// Food items logged in meals
export const foodItems = sqliteTable("food_items", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  date: text("date").notNull(), // YYYY-MM-DD
  mealType: text("meal_type").notNull(), // breakfast | lunch | dinner | snack
  name: text("name").notNull(),
  calories: real("calories").notNull(), // kcal
  protein: real("protein"), // g
  carbs: real("carbs"), // g
  fat: real("fat"), // g
  servingSize: text("serving_size"), // e.g. "100g", "1 cup"
});

export const insertFoodItemSchema = createInsertSchema(foodItems).omit({ id: true });
export type InsertFoodItem = z.infer<typeof insertFoodItemSchema>;
export type FoodItem = typeof foodItems.$inferSelect;

// Exercise records (from Apple Health or manual)
export const exercises = sqliteTable("exercises", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  date: text("date").notNull(), // YYYY-MM-DD
  type: text("type").notNull(), // e.g. "Running", "Cycling", "Swimming"
  duration: real("duration"), // minutes
  caloriesBurned: real("calories_burned").notNull(),
  source: text("source").notNull(), // "apple_health" | "manual"
});

export const insertExerciseSchema = createInsertSchema(exercises).omit({ id: true });
export type InsertExercise = z.infer<typeof insertExerciseSchema>;
export type Exercise = typeof exercises.$inferSelect;

// Nutrition search result type (not stored in DB)
export type NutritionResult = {
  name: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  servingSize: string;
};

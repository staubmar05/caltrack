import {
  type UserProfile, type InsertUserProfile, userProfile,
  type FoodItem, type InsertFoodItem, foodItems,
  type Exercise, type InsertExercise, exercises,
} from "@shared/schema";
import { drizzle } from "drizzle-orm/better-sqlite3";
import Database from "better-sqlite3";
import { eq, and } from "drizzle-orm";

const sqlite = new Database("data.db");
sqlite.pragma("journal_mode = WAL");

export const db = drizzle(sqlite);

export interface IStorage {
  // User Profile
  getProfile(): Promise<UserProfile | undefined>;
  upsertProfile(profile: InsertUserProfile): Promise<UserProfile>;

  // Food items
  getFoodItemsByDate(date: string): Promise<FoodItem[]>;
  addFoodItem(item: InsertFoodItem): Promise<FoodItem>;
  deleteFoodItem(id: number): Promise<void>;

  // Exercises
  getExercisesByDate(date: string): Promise<Exercise[]>;
  addExercise(exercise: InsertExercise): Promise<Exercise>;
  addExercises(exerciseList: InsertExercise[]): Promise<Exercise[]>;
  deleteExercise(id: number): Promise<void>;
  deleteExercisesByDateAndSource(date: string, source: string): Promise<void>;
}

export class DatabaseStorage implements IStorage {
  async getProfile(): Promise<UserProfile | undefined> {
    return db.select().from(userProfile).get();
  }

  async upsertProfile(profile: InsertUserProfile): Promise<UserProfile> {
    const existing = await this.getProfile();
    if (existing) {
      return db.update(userProfile)
        .set(profile)
        .where(eq(userProfile.id, existing.id))
        .returning()
        .get();
    }
    return db.insert(userProfile).values(profile).returning().get();
  }

  async getFoodItemsByDate(date: string): Promise<FoodItem[]> {
    return db.select().from(foodItems).where(eq(foodItems.date, date)).all();
  }

  async addFoodItem(item: InsertFoodItem): Promise<FoodItem> {
    return db.insert(foodItems).values(item).returning().get();
  }

  async deleteFoodItem(id: number): Promise<void> {
    db.delete(foodItems).where(eq(foodItems.id, id)).run();
  }

  async getExercisesByDate(date: string): Promise<Exercise[]> {
    return db.select().from(exercises).where(eq(exercises.date, date)).all();
  }

  async addExercise(exercise: InsertExercise): Promise<Exercise> {
    return db.insert(exercises).values(exercise).returning().get();
  }

  async addExercises(exerciseList: InsertExercise[]): Promise<Exercise[]> {
    const results: Exercise[] = [];
    for (const ex of exerciseList) {
      const result = db.insert(exercises).values(ex).returning().get();
      results.push(result);
    }
    return results;
  }

  async deleteExercise(id: number): Promise<void> {
    db.delete(exercises).where(eq(exercises.id, id)).run();
  }

  async deleteExercisesByDateAndSource(date: string, source: string): Promise<void> {
    db.delete(exercises)
      .where(and(eq(exercises.date, date), eq(exercises.source, source)))
      .run();
  }
}

export const storage = new DatabaseStorage();

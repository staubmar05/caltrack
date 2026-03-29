import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { ChevronLeft, ChevronRight, Plus, Search, Trash2, Loader2, Scale, PenLine, SearchCheck } from "lucide-react";
import { today, displayDate, nextDay, prevDay } from "@/lib/date-utils";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import type { FoodItem, NutritionResult } from "@shared/schema";
import { useI18n } from "@/lib/i18n";

export default function MealLog() {
  const [selectedDate, setSelectedDate] = useState(today());
  const [dialogOpen, setDialogOpen] = useState(false);
  const { toast } = useToast();
  const { t, lang } = useI18n();

  const { data: foodItems = [], isLoading } = useQuery<FoodItem[]>({
    queryKey: ["/api/food", selectedDate],
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => apiRequest("DELETE", `/api/food/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/food", selectedDate] });
      queryClient.invalidateQueries({ queryKey: ["/api/summary", selectedDate] });
    },
  });

  const isToday = selectedDate === today();
  const mealTypes = ["breakfast", "lunch", "dinner", "snack"] as const;

  const mealLabels = {
    breakfast: t.breakfast,
    lunch: t.lunch,
    dinner: t.dinner,
    snack: t.snack,
  };

  return (
    <div className="p-4 md:p-8 max-w-4xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold tracking-tight">{t.meal_log}</h1>
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild>
            <Button data-testid="add-food-btn" size="sm">
              <Plus size={16} className="mr-1.5" />
              {t.add_food}
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>{t.add_food_item}</DialogTitle>
            </DialogHeader>
            <AddFoodForm
              date={selectedDate}
              onSuccess={() => {
                setDialogOpen(false);
                queryClient.invalidateQueries({ queryKey: ["/api/food", selectedDate] });
                queryClient.invalidateQueries({ queryKey: ["/api/summary", selectedDate] });
              }}
            />
          </DialogContent>
        </Dialog>
      </div>

      {/* Date Navigator */}
      <div className="flex items-center justify-center gap-4">
        <Button variant="ghost" size="icon" onClick={() => setSelectedDate(prevDay(selectedDate))}>
          <ChevronLeft size={20} />
        </Button>
        <div className="text-center">
          <p className="text-sm font-medium">{displayDate(selectedDate)}</p>
          {isToday && <p className="text-xs text-muted-foreground">{t.today}</p>}
        </div>
        <Button variant="ghost" size="icon" onClick={() => setSelectedDate(nextDay(selectedDate))} disabled={isToday}>
          <ChevronRight size={20} />
        </Button>
      </div>

      {/* Meal Sections */}
      {mealTypes.map((mealType) => {
        const items = foodItems.filter((f) => f.mealType === mealType);
        const total = items.reduce((sum, f) => sum + f.calories, 0);
        return (
          <Card key={mealType}>
            <CardHeader className="pb-2">
              <div className="flex justify-between items-center">
                <CardTitle className="text-base font-medium">{mealLabels[mealType]}</CardTitle>
                <span className="text-sm text-muted-foreground tabular-nums">{Math.round(total)} kcal</span>
              </div>
            </CardHeader>
            <CardContent className="pb-4">
              {items.length === 0 ? (
                <p className="text-sm text-muted-foreground py-2">{t.no_items_logged}</p>
              ) : (
                <div className="space-y-2">
                  {items.map((item) => (
                    <div key={item.id} className="flex items-center justify-between py-2 border-b border-border last:border-0">
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium truncate">{item.name}</p>
                        <div className="flex gap-3 text-xs text-muted-foreground mt-0.5">
                          {item.servingSize && <span>{item.servingSize}</span>}
                          {item.protein != null && <span>P: {item.protein}g</span>}
                          {item.carbs != null && <span>C: {item.carbs}g</span>}
                          {item.fat != null && <span>F: {item.fat}g</span>}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 ml-3">
                        <span className="text-sm font-medium tabular-nums whitespace-nowrap">
                          {Math.round(item.calories)} kcal
                        </span>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 text-muted-foreground hover:text-destructive"
                          onClick={() => deleteMutation.mutate(item.id)}
                          data-testid={`delete-food-${item.id}`}
                        >
                          <Trash2 size={14} />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}

type EntryMode = "quick_search" | "search_weigh" | "manual";

function AddFoodForm({ date, onSuccess }: { date: string; onSuccess: () => void }) {
  const [mealType, setMealType] = useState<string>("breakfast");
  const [mode, setMode] = useState<EntryMode>("quick_search");
  const [searchQuery, setSearchQuery] = useState("");
  const [isSearching, setIsSearching] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [results, setResults] = useState<NutritionResult[]>([]);

  // Manual entry fields
  const [manualName, setManualName] = useState("");
  const [manualCalories, setManualCalories] = useState("");
  const [manualProtein, setManualProtein] = useState("");
  const [manualCarbs, setManualCarbs] = useState("");
  const [manualFat, setManualFat] = useState("");
  const [manualServing, setManualServing] = useState("");

  // Search & Weigh: selected product + weight
  const [selectedProduct, setSelectedProduct] = useState<NutritionResult | null>(null);
  const [weightGrams, setWeightGrams] = useState<string>("100");

  const { toast } = useToast();
  const { t, lang } = useI18n();

  const addMutation = useMutation({
    mutationFn: (data: any) => apiRequest("POST", "/api/food", data),
    onSuccess: () => {
      toast({ title: t.food_item_added });
      onSuccess();
    },
    onError: (err: any) => {
      toast({ title: t.error, description: err.message, variant: "destructive" });
    },
  });

  const switchMode = (newMode: EntryMode) => {
    setMode(newMode);
    setSelectedProduct(null);
    setResults([]);
    setSearchQuery("");
    setHasSearched(false);
  };

  const handleSearch = async () => {
    if (!searchQuery.trim()) return;
    setIsSearching(true);
    setSelectedProduct(null);
    setHasSearched(false);
    try {
      const res = await apiRequest("GET", `/api/nutrition/search?q=${encodeURIComponent(searchQuery)}&lang=${lang}`);
      const data = await res.json();
      setResults(data);
      setHasSearched(true);
    } catch (err) {
      toast({ title: t.search_failed, description: t.could_not_find, variant: "destructive" });
      setHasSearched(true);
    } finally {
      setIsSearching(false);
    }
  };

  // Quick Search: click a result → add immediately (per 100g)
  const handleQuickAdd = (result: NutritionResult) => {
    addMutation.mutate({
      date,
      mealType,
      name: result.name,
      calories: result.calories,
      protein: result.protein,
      carbs: result.carbs,
      fat: result.fat,
      servingSize: "100g",
    });
  };

  // Search & Weigh: click a result → select it for weighing
  const selectResult = (result: NutritionResult) => {
    setSelectedProduct(result);
    setWeightGrams("100");
  };

  // Calculate scaled values based on weight (nutrition data is per 100g)
  const weight = parseFloat(weightGrams) || 0;
  const scale = weight / 100;
  const scaled = selectedProduct
    ? {
        calories: Math.round(selectedProduct.calories * scale),
        protein: Math.round(selectedProduct.protein * scale * 10) / 10,
        carbs: Math.round(selectedProduct.carbs * scale * 10) / 10,
        fat: Math.round(selectedProduct.fat * scale * 10) / 10,
      }
    : null;

  const handleConfirmProduct = () => {
    if (!selectedProduct || weight <= 0) return;
    addMutation.mutate({
      date,
      mealType,
      name: selectedProduct.name,
      calories: scaled!.calories,
      protein: scaled!.protein,
      carbs: scaled!.carbs,
      fat: scaled!.fat,
      servingSize: `${weight}g`,
    });
  };

  const handleManualAdd = () => {
    if (!manualName || !manualCalories) return;
    addMutation.mutate({
      date,
      mealType,
      name: manualName,
      calories: parseFloat(manualCalories),
      protein: manualProtein ? parseFloat(manualProtein) : null,
      carbs: manualCarbs ? parseFloat(manualCarbs) : null,
      fat: manualFat ? parseFloat(manualFat) : null,
      servingSize: manualServing || null,
    });
  };

  // Shared search bar for quick_search and search_weigh
  const searchBar = (
    <div className="flex gap-2">
      <Input
        placeholder={t.search_placeholder}
        value={searchQuery}
        onChange={(e) => setSearchQuery(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && handleSearch()}
        data-testid="food-search-input"
      />
      <Button onClick={handleSearch} disabled={isSearching} data-testid="food-search-btn">
        {isSearching ? <Loader2 size={16} className="animate-spin" /> : <Search size={16} />}
      </Button>
    </div>
  );

  // No results message
  const noResults = hasSearched && !isSearching && results.length === 0 && (
    <div className="py-6 text-center" data-testid="no-results">
      <p className="text-sm text-muted-foreground">{t.no_results_for(searchQuery)}</p>
      <p className="text-xs text-muted-foreground mt-1">{t.try_different}</p>
    </div>
  );

  return (
    <div className="space-y-4">
      {/* Meal Type Selector */}
      <div>
        <label className="text-sm font-medium mb-1.5 block">{t.meal}</label>
        <Select value={mealType} onValueChange={setMealType}>
          <SelectTrigger data-testid="meal-type-select">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="breakfast">{t.breakfast}</SelectItem>
            <SelectItem value="lunch">{t.lunch}</SelectItem>
            <SelectItem value="dinner">{t.dinner}</SelectItem>
            <SelectItem value="snack">{t.snack}</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* 3-mode toggle */}
      <div className="grid grid-cols-3 gap-1.5">
        <Button
          variant={mode === "quick_search" ? "default" : "outline"}
          size="sm"
          onClick={() => switchMode("quick_search")}
          className="text-xs h-auto min-h-10 py-2 px-2 whitespace-normal text-center leading-tight"
          data-testid="mode-quick-search"
        >
          <SearchCheck size={14} className="mr-1 shrink-0" />
          {t.quick_add}
        </Button>
        <Button
          variant={mode === "search_weigh" ? "default" : "outline"}
          size="sm"
          onClick={() => switchMode("search_weigh")}
          className="text-xs h-auto min-h-10 py-2 px-2 whitespace-normal text-center leading-tight"
          data-testid="mode-search-weigh"
        >
          <Scale size={14} className="mr-1 shrink-0" />
          {t.search_and_weigh}
        </Button>
        <Button
          variant={mode === "manual" ? "default" : "outline"}
          size="sm"
          onClick={() => switchMode("manual")}
          className="text-xs h-auto min-h-10 py-2 px-2 whitespace-normal text-center leading-tight"
          data-testid="mode-manual"
        >
          <PenLine size={14} className="mr-1 shrink-0" />
          {t.manual}
        </Button>
      </div>

      {/* Mode description */}
      <p className="text-xs text-muted-foreground -mt-2">
        {mode === "quick_search" && t.quick_add_desc}
        {mode === "search_weigh" && t.search_weigh_desc}
        {mode === "manual" && t.manual_desc}
      </p>

      {/* ========== MODE 1: Quick Search & Add ========== */}
      {mode === "quick_search" && (
        <>
          {searchBar}
          {noResults}
          {results.length > 0 && (
            <div className="space-y-1 max-h-64 overflow-y-auto">
              {results.map((result, i) => (
                <button
                  key={i}
                  onClick={() => handleQuickAdd(result)}
                  className="w-full text-left p-3 rounded-md border border-border hover:bg-muted transition-colors"
                  data-testid={`quick-result-${i}`}
                >
                  <p className="text-sm font-medium truncate">{result.name}</p>
                  <div className="flex gap-3 text-xs text-muted-foreground mt-1">
                    <span className="font-medium text-foreground">{result.calories} kcal</span>
                    <span>P: {result.protein}g</span>
                    <span>C: {result.carbs}g</span>
                    <span>F: {result.fat}g</span>
                    <span>{t.per_100g}</span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </>
      )}

      {/* ========== MODE 2: Search & Weigh ========== */}
      {mode === "search_weigh" && (
        <>
          {searchBar}

          {/* Selected Product — weight input + live calculation */}
          {selectedProduct && scaled && (
            <div className="rounded-lg border border-primary/30 bg-primary/5 p-4 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold">{selectedProduct.name}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {t.per_100g}: {selectedProduct.calories} kcal · P: {selectedProduct.protein}g · C: {selectedProduct.carbs}g · F: {selectedProduct.fat}g
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-7 px-2 text-xs text-muted-foreground"
                  onClick={() => setSelectedProduct(null)}
                  data-testid="deselect-product"
                >
                  {t.change}
                </Button>
              </div>

              <div>
                <label className="text-sm font-medium mb-1.5 block">{t.weight_grams}</label>
                <Input
                  type="number"
                  value={weightGrams}
                  onChange={(e) => setWeightGrams(e.target.value)}
                  min="1"
                  step="10"
                  placeholder="100"
                  data-testid="weight-input"
                  className="text-base"
                />
              </div>

              {/* Live-calculated values */}
              <div className="grid grid-cols-4 gap-2 text-center">
                <div className="rounded-md bg-background p-2">
                  <p className="text-lg font-semibold tabular-nums" data-testid="calc-calories">{scaled.calories}</p>
                  <p className="text-[11px] text-muted-foreground">kcal</p>
                </div>
                <div className="rounded-md bg-background p-2">
                  <p className="text-lg font-semibold tabular-nums text-blue-500" data-testid="calc-protein">{scaled.protein}</p>
                  <p className="text-[11px] text-muted-foreground">{t.protein_g}</p>
                </div>
                <div className="rounded-md bg-background p-2">
                  <p className="text-lg font-semibold tabular-nums text-amber-500" data-testid="calc-carbs">{scaled.carbs}</p>
                  <p className="text-[11px] text-muted-foreground">{t.carbs_g}</p>
                </div>
                <div className="rounded-md bg-background p-2">
                  <p className="text-lg font-semibold tabular-nums text-rose-500" data-testid="calc-fat">{scaled.fat}</p>
                  <p className="text-[11px] text-muted-foreground">{t.fat_g}</p>
                </div>
              </div>

              <Button
                onClick={handleConfirmProduct}
                disabled={weight <= 0 || addMutation.isPending}
                className="w-full"
                data-testid="confirm-product-btn"
              >
                {addMutation.isPending ? <Loader2 size={16} className="animate-spin mr-2" /> : null}
                Add {weight}g {selectedProduct.name.length > 30 ? selectedProduct.name.slice(0, 30) + "…" : selectedProduct.name}
              </Button>
            </div>
          )}

          {/* Search Results — hidden when a product is selected */}
          {!selectedProduct && (
            <>
              {noResults}
              {results.length > 0 && (
                <div className="space-y-1 max-h-64 overflow-y-auto">
                  {results.map((result, i) => (
                    <button
                      key={i}
                      onClick={() => selectResult(result)}
                      className="w-full text-left p-3 rounded-md border border-border hover:bg-muted transition-colors"
                      data-testid={`weigh-result-${i}`}
                    >
                      <p className="text-sm font-medium truncate">{result.name}</p>
                      <div className="flex gap-3 text-xs text-muted-foreground mt-1">
                        <span className="font-medium text-foreground">{result.calories} kcal</span>
                        <span>P: {result.protein}g</span>
                        <span>C: {result.carbs}g</span>
                        <span>F: {result.fat}g</span>
                        <span>{t.per_100g}</span>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </>
          )}
        </>
      )}

      {/* ========== MODE 3: Manual Entry ========== */}
      {mode === "manual" && (
        <div className="space-y-3">
          <div>
            <label className="text-sm font-medium mb-1 block">{t.food_name}</label>
            <Input
              placeholder={t.food_name_placeholder}
              value={manualName}
              onChange={(e) => setManualName(e.target.value)}
              data-testid="manual-name"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-sm font-medium mb-1 block">{t.calories_kcal}</label>
              <Input
                type="number"
                placeholder="250"
                value={manualCalories}
                onChange={(e) => setManualCalories(e.target.value)}
                data-testid="manual-calories"
              />
            </div>
            <div>
              <label className="text-sm font-medium mb-1 block">{t.serving_size}</label>
              <Input
                placeholder="100g"
                value={manualServing}
                onChange={(e) => setManualServing(e.target.value)}
                data-testid="manual-serving"
              />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="text-sm font-medium mb-1 block">{t.protein_g}</label>
              <Input
                type="number"
                placeholder="20"
                value={manualProtein}
                onChange={(e) => setManualProtein(e.target.value)}
                data-testid="manual-protein"
              />
            </div>
            <div>
              <label className="text-sm font-medium mb-1 block">{t.carbs_g}</label>
              <Input
                type="number"
                placeholder="30"
                value={manualCarbs}
                onChange={(e) => setManualCarbs(e.target.value)}
                data-testid="manual-carbs"
              />
            </div>
            <div>
              <label className="text-sm font-medium mb-1 block">{t.fat_g}</label>
              <Input
                type="number"
                placeholder="10"
                value={manualFat}
                onChange={(e) => setManualFat(e.target.value)}
                data-testid="manual-fat"
              />
            </div>
          </div>
          <Button
            onClick={handleManualAdd}
            disabled={!manualName || !manualCalories || addMutation.isPending}
            className="w-full"
            data-testid="manual-add-btn"
          >
            {addMutation.isPending ? <Loader2 size={16} className="animate-spin mr-2" /> : null}
            {t.add_food_item_btn}
          </Button>
        </div>
      )}
    </div>
  );
}

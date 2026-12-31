import 'package:pler_to_pler_app/core/services/api_service.dart';
import 'package:pler_to_pler_app/widgets/pearl_scaffold.dart';
import 'package:flutter/material.dart';
import 'package:pler_to_pler_app/core/themes/p2p_design_tokens.dart';
import 'package:pler_to_pler_app/core/services/tenant_brand_service.dart';
import 'package:get/get.dart';
import 'package:intl/intl.dart';
import 'package:pler_to_pler_app/features/profile/presentation/controllers/profile_controller.dart';
import 'package:pler_to_pler_app/features/user/meal_plan/data/meal_plan_store.dart';

const _orange = Color(0xFFFF7617);
const _ink = Color(0xFF20242B);
const _muted = Color(0xFF717985);
const _surface = Color(0xFFF8F9FA);
const _meals = ['Breakfast', 'Lunch', 'Dinner'];

// Bundled photography is presentation-only. A saved catalog food gets the
// same photo after deserialization; custom foods never inherit a misleading
// photo just because their name happens to match a catalog item.
const _catalogPhotos = <String, String>{
  'Oatmeal (cooked)': 'oatmeal',
  'Egg Whites': 'egg_whites',
  'Whole Egg': 'whole_egg',
  'Protein Powder (Whey)': 'whey_protein',
  'Almond Milk (Unsweetened)': 'almond_milk',
  'Blueberries': 'blueberries',
  'Chicken Breast': 'chicken_breast',
  'Banana': 'banana',
  'Greek Yogurt (Plain)': 'greek_yogurt',
  'Brown Rice (cooked)': 'brown_rice',
  'Quinoa (cooked)': 'quinoa',
  'Ground Turkey (93%)': 'ground_turkey',
  'Broccoli (steamed)': 'broccoli',
  'Avocado': 'avocado',
  'Sweet Potato (baked)': 'sweet_potato',
  'Salmon (Atlantic)': 'salmon',
  'Lean Steak (sirloin)': 'steak',
  'Whole Grain Pasta': 'whole_grain_pasta',
  'Asparagus': 'asparagus',
  'Olive Oil': 'olive_oil',
};

String? _photoFor(MealFood food) {
  final catalog = exampleFoods.where((item) => item.name == food.name);
  if (catalog.isEmpty) return null;
  final entry = catalog.first;
  if (entry.serving != food.serving || entry.calories != food.calories ||
      entry.protein != food.protein || entry.carbs != food.carbs ||
      entry.fats != food.fats) return null;
  final key = _catalogPhotos[food.name];
  return key == null ? null : 'assets/images/meal_food/$key.jpg';
}

String _mealPhoto(String meal) {
  final key = meal == 'Breakfast' ? 'oatmeal'
      : meal == 'Lunch' ? 'chicken_breast' : 'salmon';
  return 'assets/images/meal_food/$key.jpg';
}

class _FoodThumbnail extends StatelessWidget {
  const _FoodThumbnail({this.food, this.asset, this.size = 38});
  final MealFood? food;
  final String? asset;
  final double size;

  @override
  Widget build(BuildContext context) {
    final path = asset ?? (food == null ? null : _photoFor(food!));
    final placeholder = Container(
      width: size, height: size, alignment: Alignment.center,
      decoration: BoxDecoration(color: const Color(0xFFFFF0E7),
        borderRadius: BorderRadius.circular(10)),
      child: const Icon(Icons.restaurant_outlined, color: _orange, size: 18),
    );
    if (path == null) return placeholder;
    return ClipRRect(borderRadius: BorderRadius.circular(10),
      child: Image.asset(path, width: size, height: size, fit: BoxFit.cover,
        errorBuilder: (_, __, ___) => placeholder));
  }
}

class _MealSuggestion {
  const _MealSuggestion(this.name, this.entries);
  final String name;
  final List<MealEntry> entries;
}

List<_MealSuggestion> _suggestionsFor(String meal) {
  const recipes = <String, Map<String, Map<String, double>>>{
    'Breakfast': {
      'Protein Oats': {'Oatmeal (cooked)': 1, 'Protein Powder (Whey)': 1, 'Banana': .5},
      'Egg White Omelet': {'Egg Whites': 1, 'Whole Egg': 1, 'Broccoli (steamed)': .5},
      'Greek Yogurt Bowl': {'Greek Yogurt (Plain)': 1, 'Blueberries': 1, 'Banana': .5},
      'Protein Smoothie': {'Protein Powder (Whey)': 1, 'Banana': 1, 'Almond Milk (Unsweetened)': 1},
    },
    'Lunch': {
      'Grilled Chicken Bowl': {'Chicken Breast': 1, 'Brown Rice (cooked)': 1, 'Broccoli (steamed)': 1},
      'Turkey Wrap': {'Ground Turkey (93%)': 1, 'Whole Wheat Tortilla': 1, 'Avocado': .5},
      'Salmon Quinoa Bowl': {'Salmon (Atlantic)': 1, 'Quinoa (cooked)': 1, 'Broccoli (steamed)': 1},
    },
    'Dinner': {
      'Salmon & Sweet Potato': {'Salmon (Atlantic)': 1, 'Sweet Potato (baked)': 1, 'Asparagus': 1},
      'Steak & Rice': {'Lean Steak (sirloin)': 1, 'Brown Rice (cooked)': 1, 'Asparagus': 1},
      'Chicken Pasta': {'Chicken Breast': 1, 'Whole Grain Pasta': 1, 'Broccoli (steamed)': 1},
    },
  };
  final catalog = {for (final food in exampleFoods) food.name: food};
  return (recipes[meal] ?? const <String, Map<String, double>>{}).entries.map((recipe) {
    final ingredients = <MealEntry>[
      for (final part in recipe.value.entries)
        if (catalog[part.key] != null) MealEntry(catalog[part.key]!, part.value),
    ];
    return _MealSuggestion(recipe.key, ingredients);
  }).toList();
}

class MealPlanScreen extends StatefulWidget {
  const MealPlanScreen({super.key});
  @override
  State<MealPlanScreen> createState() => _MealPlanScreenState();
}

class _MealPlanScreenState extends State<MealPlanScreen> {
  MealPlanStore? store;
  DateTime date = DateTime.now();
  String? error;
  int dashboardTab = 0;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() => error = null);
    try {
      if (!Get.isRegistered<ProfileController>()) {
        throw StateError('Your account is loading. Please retry.');
      }
      final profile = ProfileController.to;
      if (profile.userData?.sId == null) await profile.loadData();
      final id = profile.userData?.sId;
      if (id == null || id.isEmpty) throw StateError('Your account is loading. Please retry.');
      final loaded = await MealPlanStore.open(id);
      if (mounted) setState(() => store = loaded);
    } catch (cause) {
      if (mounted) setState(() => error = cause.toString().replaceFirst('Bad state: ', ''));
    }
  }

  Future<void> _generate() async {
    final data = store;
    if (data == null) return;
    final saved = await Navigator.of(context).push<bool>(
      MaterialPageRoute<bool>(builder: (_) => _PrepReview(data, date)),
    );
    if (!mounted) return;
    setState(() {
      if (saved == true) dashboardTab = 1;
    });
  }

  Future<void> _open(String meal) async {
    final data = store;
    if (data == null) return;
    final changed = await Navigator.push<bool>(
      context,
      MaterialPageRoute(builder: (_) => _MealBuilder(store: data, meal: meal, date: date)),
    );
    if (changed == true && mounted) setState(() {});
  }

  @override
  Widget build(BuildContext context) {
    final data = store;
    if (data == null) {
      return PearlScaffold(
        appBar: AppBar(title: const Text('Nutrition')),
        body: Center(child: error == null
            ? const CircularProgressIndicator(color: _orange)
            : Column(mainAxisSize: MainAxisSize.min, children: [
                Text(error!, textAlign: TextAlign.center),
                TextButton(onPressed: _load, child: const Text('Retry')),
              ])),
      );
    }
    var total = MealMacros.zero;
    final goal = data.dailyTarget;
    for (final meal in _meals) {
      total += MealMacros.total(data.readMeal(date, meal));
    }
    final progress = goal.calories <= 0 ? 0.0 : total.calories / goal.calories;
    return PearlScaffold(
      backgroundColor: Colors.white,
      appBar: AppBar(
        backgroundColor: Colors.white,
        surfaceTintColor: Colors.white,
        title: const Text('Nutrition', style: TextStyle(fontSize: 20, fontWeight: FontWeight.w500)),
        actions: [TextButton.icon(
          icon: const Icon(Icons.calendar_today_outlined, size: 16),
          label: Text(DateFormat('MMM d').format(date)),
          onPressed: () async {
            final picked = await showDatePicker(
              context: context, initialDate: date,
              firstDate: DateTime(2020),
              lastDate: DateTime.now().add(const Duration(days: 365)),
            );
            if (picked != null && mounted) setState(() => date = picked);
          },
        )],
      ),
      body: SafeArea(child: ListView(padding: const EdgeInsets.fromLTRB(20, 12, 20, 32), children: [
        const Text('FUEL A BETTER YOU', style: TextStyle(fontSize: 10, letterSpacing: 1.8, color: _muted)),
        const SizedBox(height: 12),
        _SectionTabs(labels: const ['Macros', 'Meals', 'Insights'], selected: dashboardTab,
          onChanged: (value) => setState(() => dashboardTab = value)),
        if (dashboardTab == 1) ...[
          const SizedBox(height: 18),
          _PrepButton(_generate),
        ],
        if (dashboardTab != 1) ...[
        const SizedBox(height: 22),
        LayoutBuilder(builder: (context, constraints) {
          final ring = Center(child: SizedBox(width: 150, height: 150, child: Stack(fit: StackFit.expand, children: [
          CircularProgressIndicator(value: progress.clamp(0, 1).toDouble(),
            strokeWidth: 9, strokeCap: StrokeCap.round,
            backgroundColor: const Color(0xFFEEF1F7), color: _orange),
          Column(mainAxisAlignment: MainAxisAlignment.center, children: [
            Text('${(progress * 100).round()}%', style: const TextStyle(fontSize: 28,
              color: _ink, fontWeight: FontWeight.w600)),
            const SizedBox(height: 2),
            const Text('Daily Goal', style: TextStyle(fontSize: 12, color: _muted)),
            const SizedBox(height: 5),
            Text('${total.calories.round()} / ${goal.calories.round()} kcal',
              style: const TextStyle(fontSize: 11, color: _ink, fontWeight: FontWeight.w600)),
          ]),
        ])));
          if (dashboardTab == 2) return ring;
          final button = _PrepButton(_generate);
          if (constraints.maxWidth < 300 || MediaQuery.textScalerOf(context).scale(16) > 18) {
            return Column(children: [ring, const SizedBox(height: 18), button]);
          }
          return Row(children: [
            Expanded(flex: 4, child: FittedBox(fit: BoxFit.scaleDown,
              child: SizedBox.square(dimension: 162, child: ring))),
            const SizedBox(width: 12),
            Expanded(flex: 5, child: button),
          ]);
        }),
        const SizedBox(height: 20),
        _Card(child: Padding(padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 16),
          child: _DailyMacroSummary(total: total, goal: goal))),
        const SizedBox(height: 12),
        Text('Remaining: ${(goal.calories - total.calories).clamp(0, double.infinity).round()} kcal · '
            '${(goal.protein - total.protein).clamp(0, double.infinity).round()}g protein · '
            '${(goal.carbs - total.carbs).clamp(0, double.infinity).round()}g carbs · '
            '${(goal.fats - total.fats).clamp(0, double.infinity).round()}g fats',
            style: const TextStyle(color: _muted, fontSize: 11, height: 1.5)),
        const SizedBox(height: 8),
        Align(alignment: Alignment.centerRight, child: TextButton.icon(
          icon: const Icon(Icons.tune_outlined, size: 16),
          style: TextButton.styleFrom(foregroundColor: _orange,
            textStyle: const TextStyle(fontSize: 12, fontWeight: FontWeight.w600)),
          label: const Text('Edit daily targets'),
          onPressed: () async {
            final updated = await _editMacros(context, goal, 'Daily targets');
            if (updated != null && await data.saveDailyTarget(updated) && mounted) setState(() {});
          },
        )),
        const SizedBox(height: 8),

        ],
        const SizedBox(height: 24),
        if (dashboardTab == 2) const Text('Your totals update as you save meals for this day.',
          style: TextStyle(color: _muted, fontSize: 12)),
        const SizedBox(height: 8),
        const Text('Meal prep', style: TextStyle(fontSize: 18, fontWeight: FontWeight.w500, color: _ink)),
        const SizedBox(height: 3),
        const Text('Plan your meals, hit your macros.', style: TextStyle(color: _muted, fontSize: 12)),
        const SizedBox(height: 16),
        for (final meal in _meals)
          Padding(padding: const EdgeInsets.only(bottom: 10), child: DecoratedBox(decoration: P2PGlass.choice(context, 18).copyWith(boxShadow: P2PShadows.card), child: ListTile(
            onTap: () => _open(meal),
            contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 6),
            leading: _FoodThumbnail(asset: _mealPhoto(meal), size: 52),
            title: Text(meal, style: const TextStyle(fontSize: 14, color: _ink, fontWeight: FontWeight.w600)),
            subtitle: Text(data.readMeal(date, meal).isEmpty
                ? 'Add your ${meal.toLowerCase()} prep'
                : '${data.readMeal(date, meal).length} foods · '
                  '${MealMacros.total(data.readMeal(date, meal)).calories.round()} kcal',
                style: const TextStyle(fontSize: 11, color: _muted, height: 1.35)),
            trailing: const Icon(Icons.chevron_right, color: _muted, size: 20),
          ))),
        _Card(child: SwitchListTile.adaptive(
          title: const Text('Macro reminders', style: TextStyle(fontSize: 13, fontWeight: FontWeight.w600)),
          subtitle: const Text('Keep your reminder preference', style: TextStyle(fontSize: 11)),
          value: data.remindersEnabled,
          activeColor: _orange,
          onChanged: (value) async {
            if (await data.setRemindersEnabled(value) && mounted) setState(() {});
          },
        )),
      ])),
    );
  }
}

class _MealBuilder extends StatefulWidget {
  const _MealBuilder({required this.store, required this.meal, required this.date});
  final MealPlanStore store;
  final String meal;
  final DateTime date;
  @override
  State<_MealBuilder> createState() => _MealBuilderState();
}

class _MealBuilderState extends State<_MealBuilder> {
  late List<MealEntry> entries;
  late MealMacros goal;
  int tab = 0;

  @override
  void initState() {
    super.initState();
    entries = widget.store.readMeal(widget.date, widget.meal);
    goal = widget.store.readTarget(widget.meal);
  }

  Future<void> _review() async {
    final saved = await Navigator.push<bool>(context, MaterialPageRoute(
      builder: (_) => _MealReview(store: widget.store, meal: widget.meal,
        date: widget.date, entries: entries)));
    if (!mounted) return;
    if (saved == true) {
      Navigator.pop(context, true);
    } else {
      setState(() {});
    }
  }

  Future<void> _add() async {
    final selected = await Navigator.push<MealEntry>(
      context, MaterialPageRoute(builder: (_) => _AddFood(store: widget.store, meal: widget.meal)),
    );
    if (selected != null && mounted) {
      setState(() => entries.add(selected));
      await _review();
    }
  }

  Future<void> _editGoal() async {
    final updated = await _editMacros(context, goal, '${widget.meal} targets');
    if (updated != null && await widget.store.saveTarget(widget.meal, updated) && mounted) {
      setState(() => goal = updated);
    }
  }

  @override
  Widget build(BuildContext context) {
    final suggestions = _suggestionsFor(widget.meal);
    final savedMeal = widget.store.readSavedMeal(widget.meal);
    return PearlScaffold(
      backgroundColor: _surface,
      appBar: AppBar(backgroundColor: Colors.white, foregroundColor: _ink,
        surfaceTintColor: Colors.white,
        title: Text(widget.meal, style: const TextStyle(fontSize: 19, fontWeight: FontWeight.w600))),
      body: SafeArea(child: ListView(padding: const EdgeInsets.fromLTRB(18, 10, 18, 30), children: [
        _MealHero(meal: widget.meal),
        const SizedBox(height: 14),
        Text(DateFormat('EEEE, MMM d').format(widget.date),
          style: const TextStyle(fontSize: 11, color: _muted)),
        const SizedBox(height: 12),
        _Card(child: Padding(padding: const EdgeInsets.all(14), child: Column(children: [
          Row(children: [Expanded(child: Text('Target Macros (${widget.meal})',
            style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w600))),
            TextButton(onPressed: _editGoal, child: const Text('Edit', style: TextStyle(color: _orange)))]),
          _MacroRow(goal, showIcons: true),
        ]))),
        const SizedBox(height: 16),
        _SectionTabs(labels: const ['Suggested', 'My Meals', 'Recipes'], selected: tab,
          onChanged: (value) => setState(() => tab = value)),
        const SizedBox(height: 10),
        if (tab == 0) const Text('Examples are estimates. Check your food label.',
          style: TextStyle(color: _muted, fontSize: 11)),
        if (tab == 0) for (final suggestion in suggestions)
          Padding(padding: const EdgeInsets.only(top: 7), child: _SuggestedMealRow(
            suggestion: suggestion,
            onAdd: () async {
              setState(() => entries.addAll(suggestion.entries));
              await _review();
            },
          )),
        if (tab == 1 && savedMeal.isNotEmpty) Padding(
          padding: const EdgeInsets.only(top: 7), child: _Card(child: ListTile(
            leading: _FoodThumbnail(food: savedMeal.first.food, size: 40),
            title: Text('Saved ${widget.meal}', style: const TextStyle(fontSize: 13,
              fontWeight: FontWeight.w600)),
            subtitle: Text('${savedMeal.length} foods · ${MealMacros.total(savedMeal).calories.round()} kcal',
              style: const TextStyle(fontSize: 11, color: _muted)),
            trailing: IconButton(tooltip: 'Add saved ${widget.meal}',
              icon: const Icon(Icons.add_circle_outline, color: _orange),
              onPressed: () async {
                setState(() => entries.addAll(savedMeal));
                await _review();
              }),
          ))),
        if (tab != 0 && (tab != 1 || savedMeal.isEmpty)) Padding(padding: const EdgeInsets.symmetric(vertical: 14),
          child: Text(tab == 2 ? 'No recipes saved yet. Add your own food below.'
              : 'A saved meal appears here after you build and save it.',
            style: const TextStyle(color: _muted, fontSize: 12))),
        const SizedBox(height: 14),
        OutlinedButton.icon(onPressed: _add, icon: const Icon(Icons.add), label: const Text('Add Food or Create Custom Food')),
        if (entries.isNotEmpty) ...[
        const SizedBox(height: 12),
        FilledButton(onPressed: _review,
          style: FilledButton.styleFrom(backgroundColor: _orange, minimumSize: const Size.fromHeight(48)),
          child: Text('Review ${widget.meal} · ${entries.length} foods')),
        ],
      ])),
    );
  }
}

class _MealReview extends StatefulWidget {
  const _MealReview({required this.store, required this.meal,
    required this.date, required this.entries});

  final MealPlanStore store;
  final String meal;
  final DateTime date;
  final List<MealEntry> entries;

  @override
  State<_MealReview> createState() => _MealReviewState();
}

class _MealReviewState extends State<_MealReview> {
  bool saving = false;

  Future<void> _add() async {
    final selected = await Navigator.push<MealEntry>(context, MaterialPageRoute(
      builder: (_) => _AddFood(store: widget.store, meal: widget.meal)));
    if (selected != null && mounted) setState(() => widget.entries.add(selected));
  }

  Future<void> _save() async {
    if (saving) return;
    setState(() => saving = true);
    try {
      if (!await widget.store.saveMeal(widget.date, widget.meal, widget.entries)) {
        throw StateError('Could not save this meal');
      }
      if (mounted) Navigator.pop(context, true);
    } catch (cause) {
      if (mounted) ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('$cause')));
    } finally {
      if (mounted) setState(() => saving = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final totals = MealMacros.total(widget.entries);
    return PearlScaffold(
      backgroundColor: _surface,
      appBar: AppBar(backgroundColor: Colors.white, foregroundColor: _ink,
        surfaceTintColor: Colors.white,
        title: Text(widget.meal, style: const TextStyle(fontSize: 19, fontWeight: FontWeight.w600)),
        actions: [TextButton(onPressed: saving ? null : _save, child: const Text('Save'))]),
      body: SafeArea(child: ListView(padding: const EdgeInsets.fromLTRB(18, 14, 18, 30), children: [
        _Card(child: Padding(padding: const EdgeInsets.fromLTRB(15, 12, 15, 7),
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text('Your ${widget.meal}', style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w600)),
            const SizedBox(height: 9),
            if (widget.entries.isEmpty) const Padding(padding: EdgeInsets.symmetric(vertical: 18),
              child: Text('No foods yet. Add a food below.', style: TextStyle(color: _muted, fontSize: 12))),
            for (var i = 0; i < widget.entries.length; i++) ...[
              if (i > 0) const Divider(height: 1),
              Padding(padding: const EdgeInsets.symmetric(vertical: 7), child: Row(children: [
                _FoodThumbnail(food: widget.entries[i].food, size: 38),
                const SizedBox(width: 9),
                Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Text(widget.entries[i].food.name, maxLines: 2, overflow: TextOverflow.ellipsis,
                    style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w600)),
                  Text('${widget.entries[i].quantity.toStringAsFixed(widget.entries[i].quantity % 1 == 0 ? 0 : 1)} × '
                    '${widget.entries[i].food.serving} · '
                    '${(widget.entries[i].food.calories * widget.entries[i].quantity).round()} kcal',
                    style: const TextStyle(fontSize: 10, color: _muted)),
                ])),
                IconButton(tooltip: 'Remove ${widget.entries[i].food.name}',
                  onPressed: () => setState(() => widget.entries.removeAt(i)),
                  icon: const Icon(Icons.remove_circle_outline, color: _muted, size: 21)),
              ])),
            ],
          ]))),
        const SizedBox(height: 10),
        OutlinedButton.icon(onPressed: _add, icon: const Icon(Icons.add, size: 18),
          label: const Text('Add Food'),
          style: OutlinedButton.styleFrom(minimumSize: const Size.fromHeight(46))),
        const SizedBox(height: 14),
        _Card(child: Padding(padding: const EdgeInsets.all(15), child: Column(
          crossAxisAlignment: CrossAxisAlignment.start, children: [
            const Text('Meal Totals', style: TextStyle(fontSize: 14, fontWeight: FontWeight.w600)),
            const SizedBox(height: 16),
            _MacroRow(totals, showIcons: true),
          ]))),
        const SizedBox(height: 15),
        FilledButton(onPressed: saving ? null : _save,
          style: FilledButton.styleFrom(backgroundColor: _orange, minimumSize: const Size.fromHeight(48)),
          child: Text(saving ? 'Saving…' : 'Save ${widget.meal}')),
      ])),
    );
  }
}

class _AddFood extends StatefulWidget {
  const _AddFood({required this.store, required this.meal});
  final MealPlanStore store;
  final String meal;
  @override
  State<_AddFood> createState() => _AddFoodState();
}

class _AddFoodState extends State<_AddFood> {
  final search = TextEditingController();
  String filter = 'All';
  @override
  void dispose() { search.dispose(); super.dispose(); }

  Future<void> _custom() async {
    final fields = List.generate(6, (_) => TextEditingController());
    final form = GlobalKey<FormState>();
    final food = await showDialog<MealFood>(context: context, builder: (dialog) => AlertDialog(
      title: const Text('Add your food'),
      content: Form(key: form, child: SingleChildScrollView(child: Column(
        mainAxisSize: MainAxisSize.min, children: [
        for (var i = 0; i < fields.length; i++) Padding(padding: const EdgeInsets.only(bottom: 7),
          child: TextFormField(controller: fields[i],
            keyboardType: i < 2 ? TextInputType.text : const TextInputType.numberWithOptions(decimal: true),
            decoration: InputDecoration(labelText: ['Food name', 'Serving size', 'Calories',
                'Protein (g)', 'Carbs (g)', 'Fats (g)'][i]),
            validator: (value) {
              if (value == null || value.trim().isEmpty) return 'Required';
              if (i > 1 && (double.tryParse(value) == null || double.parse(value) < 0)) return 'Enter 0 or more';
              return null;
            })),
      ]))),
      actions: [
        TextButton(onPressed: () => Navigator.pop(dialog), child: const Text('Cancel')),
        TextButton(onPressed: () {
          if (!form.currentState!.validate()) return;
          Navigator.pop(dialog, MealFood(name: fields[0].text.trim(), serving: fields[1].text.trim(),
            calories: double.parse(fields[2].text), protein: double.parse(fields[3].text),
            carbs: double.parse(fields[4].text), fats: double.parse(fields[5].text)));
        }, child: const Text('Add')),
      ],
    ));
    for (final field in fields) { field.dispose(); }
    if (food == null) return;
    final saved = await widget.store.saveCustomFood(food);
    if (!mounted) return;
    if (!saved) {
      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Could not save food.')));
      return;
    }
    final quantity = await _quantity(context, food);
    if (quantity != null && mounted) Navigator.pop(context, MealEntry(food, quantity));
  }

  @override
  Widget build(BuildContext context) {
    final favorites = widget.store.favorites;
    final foods = [...widget.store.customFoods, ...exampleFoods].where((food) =>
      food.name.toLowerCase().contains(search.text.trim().toLowerCase()) &&
      (filter == 'All' || filter == 'Favorites' && favorites.contains(food.name) ||
        food.category == filter)).toList();
    return PearlScaffold(
      backgroundColor: _surface,
      appBar: AppBar(
        backgroundColor: Colors.white, foregroundColor: _ink,
        surfaceTintColor: Colors.white,
        title: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          const Text('Add Food', style: TextStyle(fontSize: 19, fontWeight: FontWeight.w600)),
          Text(widget.meal.toUpperCase(), style: const TextStyle(
            fontSize: 10, letterSpacing: 1.3, color: _muted)),
        ]),
        actions: [IconButton(tooltip: 'Close food search',
          onPressed: () => Navigator.pop(context), icon: const Icon(Icons.close, size: 19))]),
      body: SafeArea(child: Column(children: [
        Padding(padding: const EdgeInsets.fromLTRB(18, 16, 18, 8), child: TextField(
          controller: search, onChanged: (_) => setState(() {}),
          decoration: InputDecoration(hintText: 'Search foods or saved foods',
            prefixIcon: const Icon(Icons.search),
            filled: true, fillColor: Colors.white,
            border: OutlineInputBorder(borderRadius: BorderRadius.circular(14))))),
        SizedBox(height: 44, child: ListView(scrollDirection: Axis.horizontal,
          padding: const EdgeInsets.symmetric(horizontal: 18), children: [
          for (final category in ['All', 'Favorites', 'Protein', 'Carbs', 'Fats', 'Vegetables'])
            Padding(
              padding: const EdgeInsets.only(right: 6),
              child: Container(
                decoration: filter == category &&
                        P2PAccentPill.appliesToCurrentBrand
                    ? P2PAccentPill.decoration(radius: 999)
                    : null,
                child: ChoiceChip(
                  label: Text(category, style: const TextStyle(fontSize: 11)),
                  selected: filter == category,
                  selectedColor: !P2PAccentPill.appliesToCurrentBrand
                      ? _orange
                      : Colors.transparent,
                  showCheckmark: false,
                  side: filter == category &&
                          P2PAccentPill.appliesToCurrentBrand
                      ? BorderSide.none
                      : null,
                  labelStyle: TextStyle(
                    color: filter == category ? Colors.white : _ink,
                  ),
                  onSelected: (_) => setState(() => filter = category),
                ),
              ),
            ),
        ])),
        const Padding(padding: EdgeInsets.fromLTRB(18, 9, 18, 10),
          child: Text('Examples are estimates. Enter your food label values for accuracy.',
            style: TextStyle(fontSize: 11, color: _muted))),
        Expanded(child: ListView(padding: const EdgeInsets.symmetric(horizontal: 18), children: [
          for (final food in foods) Padding(padding: const EdgeInsets.only(bottom: 7),
            child: _FoodRow(food: food,
              detail: '${food.serving} · ${food.calories.round()} kcal · '
                '${food.protein.round()}g P · ${food.carbs.round()}g C · ${food.fats.round()}g F',
              action: Row(mainAxisSize: MainAxisSize.min, children: [
                IconButton(tooltip: 'Toggle favorite',
                  icon: Icon(favorites.contains(food.name) ? Icons.favorite : Icons.favorite_border,
                    size: 18, color: _orange),
                  onPressed: () async {
                    await widget.store.toggleFavorite(food.name);
                    if (mounted) setState(() {});
                  }),
                IconButton(tooltip: 'Add ${food.name}',
                  icon: const Icon(Icons.add_circle_outline, color: _orange),
                  onPressed: () async {
                    final quantity = await _quantity(context, food);
                    if (quantity != null && mounted) Navigator.pop(context, MealEntry(food, quantity));
                  }),
              ]))),
          if (foods.isEmpty) const Padding(padding: EdgeInsets.all(18),
            child: Text('No foods found. Add your own food below.', style: TextStyle(color: _muted))),
        ])),
        Padding(padding: const EdgeInsets.fromLTRB(18, 8, 18, 16),
          child: OutlinedButton.icon(onPressed: _custom,
            icon: const Icon(Icons.add), label: const Text('Add your own food'),
            style: OutlinedButton.styleFrom(minimumSize: const Size.fromHeight(48)))),
      ])),
    );
  }
}

Future<MealMacros?> _editMacros(BuildContext context, MealMacros current, String title) async {
  final fields = [current.calories, current.protein, current.carbs, current.fats]
      .map((value) => TextEditingController(text: value.round().toString())).toList();
  final result = await showDialog<MealMacros>(context: context, builder: (dialog) => AlertDialog(
    title: Text(title),
    content: SingleChildScrollView(child: Column(mainAxisSize: MainAxisSize.min, children: [
      for (var i = 0; i < 4; i++) TextField(controller: fields[i],
        keyboardType: TextInputType.number,
        decoration: InputDecoration(labelText: ['Calories', 'Protein (g)', 'Carbs (g)', 'Fats (g)'][i])),
    ])),
    actions: [
      TextButton(onPressed: () => Navigator.pop(dialog), child: const Text('Cancel')),
      TextButton(onPressed: () {
        final values = fields.map((field) => double.tryParse(field.text.trim())).toList();
        if (values.any((value) => value == null || value < 0)) return;
        Navigator.pop(dialog, MealMacros(values[0]!, values[1]!, values[2]!, values[3]!));
      }, child: const Text('Save')),
    ],
  ));
  for (final field in fields) { field.dispose(); }
  return result;
}

Future<double?> _quantity(BuildContext context, MealFood food) async {
  final controller = TextEditingController(text: '1');
  final value = await showDialog<double>(context: context, builder: (dialog) => AlertDialog(
    title: Text(food.name),
    content: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.start, children: [
      Text('Per ${food.serving}: ${food.calories.round()} kcal · '
        '${food.protein.round()}g protein · ${food.carbs.round()}g carbs · ${food.fats.round()}g fats',
        style: const TextStyle(color: _muted, fontSize: 12)),
      const SizedBox(height: 10),
      TextField(controller: controller, keyboardType: const TextInputType.numberWithOptions(decimal: true),
        decoration: const InputDecoration(labelText: 'Number of servings')),
    ]),
    actions: [
      TextButton(onPressed: () => Navigator.pop(dialog), child: const Text('Cancel')),
      TextButton(onPressed: () {
        final quantity = double.tryParse(controller.text.trim());
        if (quantity != null && quantity > 0 && quantity <= 100) Navigator.pop(dialog, quantity);
      }, child: const Text('Add')),
    ],
  ));
  controller.dispose();
  return value;
}

class _MacroRow extends StatelessWidget {
  const _MacroRow(this.value, {this.goal, this.showIcons = false});
  final MealMacros value;
  final MealMacros? goal;
  final bool showIcons;
  @override
  Widget build(BuildContext context) => Row(children: [
    for (final item in [
      ('Calories', value.calories, goal?.calories, 'kcal', Icons.local_fire_department_outlined, _orange),
      ('Protein', value.protein, goal?.protein, 'g', Icons.fitness_center_outlined, const Color(0xFFE55642)),
      ('Carbs', value.carbs, goal?.carbs, 'g', Icons.grain_outlined, const Color(0xFFE9A31B)),
      ('Fats', value.fats, goal?.fats, 'g', Icons.water_drop_outlined, const Color(0xFF489FCD)),
    ]) Expanded(child: Column(children: [
      if (showIcons) ...[
        Icon(item.$5, color: item.$6, size: 19),
        const SizedBox(height: 6),
      ],
      FittedBox(child: Text(item.$3 == null ? '${item.$2.round()}'
        : '${item.$2.round()}/${item.$3!.round()}',
        style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w600))),
      Text(item.$4, style: const TextStyle(fontSize: 10, color: _muted)),
      const SizedBox(height: 4),
      Text(item.$1, style: const TextStyle(fontSize: 10, color: _muted)),
    ])),
  ]);
}

class _DailyMacroSummary extends StatelessWidget {
  const _DailyMacroSummary({required this.total, required this.goal});
  final MealMacros total;
  final MealMacros goal;

  @override
  Widget build(BuildContext context) {
    final metrics = [
      ('Calories', total.calories, goal.calories, 'kcal', Icons.local_fire_department_outlined, _orange),
      ('Protein', total.protein, goal.protein, 'g', Icons.fitness_center_outlined, const Color(0xFFE55642)),
      ('Carbs', total.carbs, goal.carbs, 'g', Icons.grain_outlined, const Color(0xFFE9A31B)),
      ('Fats', total.fats, goal.fats, 'g', Icons.water_drop_outlined, const Color(0xFF489FCD)),
    ];
    return Row(children: [
      for (var i = 0; i < metrics.length; i++) ...[
        if (i > 0) Container(width: 1, height: 72, color: const Color(0xFFF0F1F4)),
        Expanded(child: Column(mainAxisSize: MainAxisSize.min, children: [
          Container(width: 34, height: 34,
            decoration: BoxDecoration(color: metrics[i].$6.withOpacity(.09), shape: BoxShape.circle),
            child: Icon(metrics[i].$5, size: 19, color: metrics[i].$6)),
          const SizedBox(height: 9),
          FittedBox(fit: BoxFit.scaleDown, child: Text(
            '${metrics[i].$2.round()}/${metrics[i].$3.round()}',
            style: const TextStyle(color: _ink, fontSize: 13, fontWeight: FontWeight.w600))),
          Text(metrics[i].$4, style: const TextStyle(fontSize: 10, color: _muted)),
          const SizedBox(height: 3),
          Text(metrics[i].$1, style: const TextStyle(fontSize: 10, color: _muted)),
        ])),
      ],
    ]);
  }
}

class _SectionTabs extends StatelessWidget {
  const _SectionTabs({required this.labels, required this.selected, required this.onChanged});
  final List<String> labels;
  final int selected;
  final ValueChanged<int> onChanged;

  @override
  Widget build(BuildContext context) => Container(
    padding: const EdgeInsets.all(3),
    decoration: BoxDecoration(color: const Color(0xFFF6F7FA),
      borderRadius: BorderRadius.circular(17),
      border: Border.all(color: const Color(0xFFEBEDF1))),
    child: Row(children: [
      for (var i = 0; i < labels.length; i++) Expanded(child: Semantics(
        button: true, selected: selected == i,
        child: InkWell(onTap: () => onChanged(i), borderRadius: BorderRadius.circular(14),
          child: AnimatedContainer(duration: const Duration(milliseconds: 200),
            curve: Curves.easeOut, height: 44, alignment: Alignment.center,
            decoration: selected == i ? P2PAccentPill.decoration(radius: 14)
              : BoxDecoration(borderRadius: BorderRadius.circular(14)),
            child: Text(labels[i], maxLines: 1, overflow: TextOverflow.ellipsis,
              style: TextStyle(fontSize: 12, fontWeight: selected == i
                ? FontWeight.w600 : FontWeight.w500,
                color: selected == i ? Colors.white : _muted)))))),
    ]),
  );
}

class _MealHero extends StatelessWidget {
  const _MealHero({required this.meal});
  final String meal;

  @override
  Widget build(BuildContext context) {
    final isBreakfast = meal == 'Breakfast';
    final isLunch = meal == 'Lunch';
    return Container(
      constraints: const BoxConstraints(minHeight: 110),
      padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 17),
      decoration: BoxDecoration(
        gradient: const LinearGradient(colors: [Colors.white, Color(0xFFFFF0E8)]),
        borderRadius: BorderRadius.circular(17),
        border: Border.all(color: const Color(0xFFF2E8E3))),
      child: Row(children: [
        Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text(isBreakfast ? 'FUEL YOUR MORNING' : isLunch ? 'POWER THROUGH' : 'RECOVER & REBUILD',
            style: const TextStyle(color: _orange, fontSize: 10, letterSpacing: 1.5,
              fontWeight: FontWeight.w600)),
          const SizedBox(height: 8),
          Text(isBreakfast ? 'A better morning builds a stronger you.'
              : isLunch ? 'Good fuel. Better performance.' : 'End the day stronger.',
            style: const TextStyle(color: _ink, fontSize: 15,
              height: 1.27, fontWeight: FontWeight.w500)),
        ])),
        const SizedBox(width: 10),
        _FoodThumbnail(asset: _mealPhoto(meal), size: 72),
      ]),
    );
  }
}

class _SuggestedMealRow extends StatelessWidget {
  const _SuggestedMealRow({required this.suggestion, required this.onAdd});
  final _MealSuggestion suggestion;
  final VoidCallback onAdd;

  @override
  Widget build(BuildContext context) {
    final total = MealMacros.total(suggestion.entries);
    return _Card(child: Padding(padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 7),
      child: Row(children: [
        _FoodThumbnail(food: suggestion.entries.isEmpty ? null : suggestion.entries.first.food,
          size: 42),
        const SizedBox(width: 9),
        Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text(suggestion.name, maxLines: 1, overflow: TextOverflow.ellipsis,
            style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w600)),
          Text(suggestion.entries.map((entry) => entry.food.name).join(', '),
            maxLines: 1, overflow: TextOverflow.ellipsis,
            style: const TextStyle(fontSize: 10, color: _muted)),
          Text('${total.calories.round()} kcal · ${total.protein.round()}g P · '
            '${total.carbs.round()}g C · ${total.fats.round()}g F',
            style: const TextStyle(fontSize: 10, color: _muted)),
        ])),
        IconButton(tooltip: 'Add ${suggestion.name}', onPressed: onAdd,
          icon: const Icon(Icons.add_circle_outline, size: 21, color: _orange)),
      ])));
  }
}

class _FoodRow extends StatelessWidget {
  const _FoodRow({required this.food, required this.detail, required this.action});
  final MealFood food;
  final String detail;
  final Widget action;
  @override
  Widget build(BuildContext context) => _Card(child: Padding(
    padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 7),
    child: Row(children: [
      _FoodThumbnail(food: food, size: 38),
      const SizedBox(width: 9),
      Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Text(food.name, maxLines: 2, overflow: TextOverflow.ellipsis,
          style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w600)),
        Text(detail, maxLines: 2, overflow: TextOverflow.ellipsis,
          style: const TextStyle(fontSize: 11, color: _muted)),
      ])),
      action,
    ]),
  ));
}

class _Card extends StatelessWidget {
  const _Card({required this.child});
  final Widget child;
  @override
  Widget build(BuildContext context) => Container(
    decoration: BoxDecoration(color: Colors.white,
      borderRadius: BorderRadius.circular(17),
      border: Border.all(color: const Color(0xFFEDEEF2)),
      boxShadow: const [BoxShadow(color: Color(0x080F172A), blurRadius: 14,
        offset: Offset(0, 4))]),
    child: child,
  );
}

// The meal-pair endpoint still ranks breakfast and dinner. Lunch is ranked locally.


// Rank each recipe at its best half-serving portion against the member's targets.
List<_MealSuggestion> _prepOptions(String meal, MealMacros target) {
  double gap(double value, double goal) => (value - goal).abs() / (goal > 0 ? goal : 10);
  double score(_MealSuggestion option) {
    final m = MealMacros.total(option.entries);
    return 2 * gap(m.calories, target.calories) +
        gap(m.protein, target.protein) +
        gap(m.carbs, target.carbs) +
        gap(m.fats, target.fats);
  }

  int compare(_MealSuggestion a, _MealSuggestion b) => score(a).compareTo(score(b));
  final options = <_MealSuggestion>[];
  for (final recipe in _suggestionsFor(meal)) {
    final portions = [
      for (final scale in [1.0, 1.5, 2.0])
        _MealSuggestion(recipe.name, [
          for (final e in recipe.entries) MealEntry(e.food, (e.quantity * scale * 2).round() / 2),
        ]),
    ]..sort(compare);
    options.add(portions.first);
  }
  return options..sort(compare);
}

class _PrepButton extends StatelessWidget {
  const _PrepButton(this.onTap);
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final accent = TenantBrandService.to.activeBrand?.primaryColor ?? _orange;
    const charcoal = Color(0xff211b19);
    return Material(
      color: charcoal,
      borderRadius: BorderRadius.circular(20),
      clipBehavior: Clip.antiAlias,
      elevation: 6,
      shadowColor: accent.withValues(alpha: .35),
      child: Stack(
        children: [
          Positioned.fill(
            child: DecoratedBox(
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  begin: Alignment.topLeft,
                  end: Alignment.bottomRight,
                  colors: [
                    Color.lerp(charcoal, accent, .6)!,
                    charcoal,
                    charcoal,
                    Color.lerp(charcoal, accent, .72)!,
                  ],
                  stops: const [0, .31, .72, 1],
                ),
              ),
            ),
          ),
          Positioned(
            top: -14,
            right: -6,
            child: ShaderMask(
              blendMode: BlendMode.dstIn,
              shaderCallback: (rect) => const RadialGradient(
                radius: .56,
                colors: [Colors.white, Colors.white, Colors.transparent],
                stops: [0, .55, 1],
              ).createShader(rect),
              child: Image.asset(
                'assets/images/meal_food/chicken_breast.jpg',
                width: 108,
                height: 88,
                fit: BoxFit.cover,
                excludeFromSemantics: true,
              ),
            ),
          ),
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 18, 12, 14),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Icon(Icons.auto_awesome, color: Color(0xffffb133), size: 26),
                const SizedBox(height: 14),
                Row(
                  children: [
                    const Expanded(
                      child: Text(
                        'Generate\nMeal Prep',
                        style: TextStyle(
                          fontSize: 16,
                          height: 1.18,
                          fontWeight: FontWeight.w600,
                          color: Colors.white,
                        ),
                      ),
                    ),
                    CircleAvatar(
                      radius: 17,
                      backgroundColor: accent,
                      child: const Icon(Icons.arrow_forward_rounded, color: Colors.white, size: 21),
                    ),
                  ],
                ),
                const SizedBox(height: 6),
                const Text(
                  'Breakfast, lunch & dinner',
                  style: TextStyle(color: Colors.white70, fontSize: 12),
                ),
              ],
            ),
          ),
          Positioned.fill(
            child: Material(
              color: Colors.transparent,
              child: Semantics(
                button: true,
                label: 'Generate Meal Prep for breakfast, lunch, and dinner',
                child: InkWell(onTap: onTap),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _PrepReview extends StatefulWidget {
  const _PrepReview(this.data, this.day);
  final MealPlanStore data;
  final DateTime day;
  @override
  State<_PrepReview> createState() => _PrepReviewState();
}

class _PrepReviewState extends State<_PrepReview> {
  final options = <String, List<_MealSuggestion>>{};
  final targetsForm = GlobalKey<FormState>();
  late final calorieTarget = _targetField(widget.data.dailyTarget.calories);
  late final proteinTarget = _targetField(widget.data.dailyTarget.protein);
  late final carbTarget = _targetField(widget.data.dailyTarget.carbs);

  TextEditingController _targetField(double value) =>
      TextEditingController(text: value.round().toString());
  late final existing = {
    for (final slot in _meals)
      if (widget.data.readMeal(widget.day, slot).isNotEmpty) slot,
  };
  final selected = <String>{};
  final saved = <String>{};
  bool busy = false;
  String? error;

  int step = 0;
  int choice = 0;
  bool generating = false;
  bool aiGenerated = false;
  final scroll = ScrollController();
  final picks = <String, _MealSuggestion>{};


  @override
  void dispose() {
    calorieTarget.dispose();
    proteinTarget.dispose();
    carbTarget.dispose();
    scroll.dispose();
    super.dispose();
  }

  void showStep(int next) {
    if (scroll.hasClients) scroll.jumpTo(0);
    setState(() {
      error = null;
      step = next;
    });
  }

  Future<void> advance() async {
    if (busy || generating) return;
    if (step == 0) {
      if (targetsForm.currentState?.validate() != true) return;
      FocusScope.of(context).unfocus();
      final calories = double.parse(calorieTarget.text.trim());
      final protein = double.parse(proteinTarget.text.trim());
      final carbs = double.parse(carbTarget.text.trim());
      const share = {'Breakfast': .30, 'Lunch': .35, 'Dinner': .35};
      for (final meal in _meals) {
        final fraction = share[meal]!;
        options[meal] = _prepOptions(meal, MealMacros(
          calories * fraction, protein * fraction, carbs * fraction,
          widget.data.readTarget(meal).fats,
        ));
      }
      setState(() { generating = true; aiGenerated = false; });
      await generatePair(calories, protein, carbs);
      if (!mounted) return;
      choice = 0;
      showStep(1);
    } else if (step == 1) {
      selected
        ..clear()
        ..addAll(_meals.where((slot) => !existing.contains(slot)));
      for (final slot in _meals) {
        picks[slot] = options[slot]![choice];
      }
      showStep(2);
    } else {
      await save();
    }
  }

  void back() {
    if (busy || generating) return;
    if (step > 0 && saved.isEmpty) {
      showStep(step - 1);
    } else {
      Navigator.pop(context, saved.isNotEmpty);
    }
  }

  Future<void> generatePair(double calories, double protein, double carbs) async {
    try {
      final response = await ApiService().post('/api/v1/meal-prep/plans', data: {
        'calories': calories, 'protein': protein, 'carbs': carbs,
      }).timeout(const Duration(seconds: 28));
      if (!mounted) return;
      final body = response.data;
      final plans = body is Map ? body['plans'] : null;
      if (body is! Map || body['source'] != 'ai_catalog' || plans is! List || plans.length != 3) {
        throw const FormatException('Invalid meal plans');
      }
      final foods = {for (final food in exampleFoods) food.name: food};
      final generated = {for (final slot in _meals) slot: <_MealSuggestion>[]};
      for (final plan in plans) {
        if (plan is! Map) throw const FormatException('Invalid plan');
        for (final slot in _meals) {
          final meal = plan[slot];
          if (meal is! Map || meal['name'] is! String || meal['ingredients'] is! List) {
            throw const FormatException('Invalid meal');
          }
          final entries = <MealEntry>[];
          final seen = <String>{};
          for (final ingredient in meal['ingredients'] as List) {
            if (ingredient is! Map) throw const FormatException('Invalid ingredient');
            final name = ingredient['food'];
            final food = foods[name];
            final quantity = ingredient['quantity'];
            if (food == null || quantity is! num || !quantity.isFinite ||
                quantity < .5 || quantity > 3 || quantity * 2 != (quantity * 2).round() ||
                !seen.add(food.name)) throw const FormatException('Invalid food portion');
            entries.add(MealEntry(food, quantity.toDouble()));
          }
          if (entries.length < 2 || entries.length > 5) throw const FormatException('Invalid ingredients');
          generated[slot]!.add(_MealSuggestion(meal['name'] as String, entries));
        }
      }
      setState(() { options.addAll(generated); aiGenerated = true; });
    } catch (_) {
      // Clearly identify local examples when the AI service is unavailable.
    } finally {
      if (mounted) setState(() => generating = false);
    }
  }

  Future<void> save() async {
    if (busy || generating || selected.isEmpty) return;
    setState(() {
      busy = true;
      error = null;
    });
    for (final slot in selected.toList()) {
      try {
        if (ProfileController.to.userData?.sId != widget.data.accountId ||
            !await widget.data.saveMeal(widget.day, slot, picks[slot]!.entries)) {
          throw StateError('Save failed');
        }
        saved.add(slot);
        selected.remove(slot);
      } catch (_) {
        if (mounted)
          setState(() {
            busy = false;
            error = 'Could not finish saving $slot. Please try again.';
          });
        return;
      }
    }
    if (mounted) Navigator.pop(context, true);
  }

  @override
  Widget build(BuildContext context) {
    final accent = TenantBrandService.to.activeBrand?.primaryColor ?? _orange;
    final locked = busy || generating;
    final canExit = step == 0 || saved.isNotEmpty;
    final titles = ['Plan your meals', 'Choose your meal plan', 'Review your meals'];
    final action = step == 0 ? 'Show meal plans' : step == 1 ? 'Review this plan'
        : busy ? 'Saving…' : selected.length == 1 ? 'Save ${selected.single}' : 'Save meal prep';
    return PopScope<bool>(
      canPop: !locked && canExit,
      onPopInvokedWithResult: (didPop, _) {
        if (!didPop && !locked && !canExit) back();
      },
      child: PearlScaffold(
        body: SafeArea(child: Column(children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(4, 8, 16, 4),
            child: Row(children: [
              IconButton(
                tooltip: canExit ? 'Close' : 'Back',
                onPressed: locked ? null : back,
                icon: Icon(canExit ? Icons.close_rounded : Icons.arrow_back_ios_new, size: 19),
              ),
              for (var i = 0; i < 3; i++)
                Expanded(child: Container(
                  height: 4,
                  margin: const EdgeInsets.symmetric(horizontal: 3),
                  decoration: BoxDecoration(
                    color: i <= step ? accent : const Color(0xFFE1E1E7),
                    borderRadius: BorderRadius.circular(8)),
                )),
              const SizedBox(width: 12),
              Text(DateFormat('MMM d').format(widget.day), style: _secondary),
            ]),
          ),
          Expanded(child: ListView(
            controller: scroll,
            padding: const EdgeInsets.fromLTRB(16, 14, 16, 24),
            children: [
              Text(titles[step], style: const TextStyle(fontSize: 21,
                letterSpacing: -.5, fontWeight: FontWeight.w500, color: _ink)),
              const SizedBox(height: 7),
              Text([
                'Set your daily preferences for breakfast, lunch, and dinner.',
                'Choose a full-day plan. Totals are estimates based on the ingredients and portions.',
                'Check the ingredients and portions. Saved meals stay unchanged unless you choose to replace them.',
              ][step], style: _secondary),
              const SizedBox(height: 16),
              if (step == 0) ...[
                Form(
                  key: targetsForm,
                  child: Column(children: [
                    _targetInput(calorieTarget, 'Calories', 'kcal', locked, allowZero: false),
                    _targetInput(proteinTarget, 'Protein', 'g', locked),
                    _targetInput(carbTarget, 'Carbs', 'g', locked),
                  ]),
                ),
                if (generating) LinearProgressIndicator(color: accent),
              ] else if (step == 1) ...[
                Text(aiGenerated ? 'AI-generated options · estimated nutrition' : 'Offline catalog suggestions · AI unavailable', style: _secondary),
                const SizedBox(height: 8),
                const Text('Review every ingredient for allergies and dietary needs before saving.', style: _secondary),
                const SizedBox(height: 8),
                for (var i = 0; i < 3; i++) _planCard(i, accent),
              ] else ...[
                for (final slot in _meals) ...[
                  _mealCard(slot, accent),
                  const SizedBox(height: 12),
                ],
                if (selected.isEmpty && !busy)
                  const Text('Select a meal to replace before saving.', style: _secondary),
              ],
            ],
          )),
          if (error != null) Padding(
            padding: const EdgeInsets.symmetric(horizontal: 16),
            child: Text(error!, style: const TextStyle(color: Colors.red))),
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 8, 16, 14),
            child: SizedBox(width: double.infinity, child: FilledButton(
              style: FilledButton.styleFrom(
                backgroundColor: accent,
                foregroundColor: ThemeData.estimateBrightnessForColor(accent) == Brightness.light
                    ? _ink : Colors.white,
                minimumSize: const Size(0, 50),
                textStyle: const TextStyle(fontSize: 15, fontWeight: FontWeight.w500)),
              onPressed: locked || (step == 2 && selected.isEmpty) ? null : advance,
              child: Text(generating ? 'Preparing meals…' : action),
            )),
          ),
        ])),
      ),
    );
  }

  Widget _targetInput(TextEditingController controller, String label, String unit,
      bool locked, {bool allowZero = true}) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 12),
      child: TextFormField(
        controller: controller,
        enabled: !locked,
        keyboardType: const TextInputType.numberWithOptions(decimal: true),
        decoration: InputDecoration(
          labelText: label, suffixText: unit, filled: true,
          fillColor: const Color(0x09000000),
          border: OutlineInputBorder(borderRadius: BorderRadius.circular(14)),
        ),
        validator: (text) {
          final value = double.tryParse(text?.trim() ?? '');
          if (value == null || !value.isFinite || value < 0 ||
              (!allowZero && value == 0)) {
            return allowZero ? 'Enter zero or a positive number.' : 'Enter a positive number.';
          }
          return null;
        },
      ),
    );
  }

  Widget _choiceCard({
    required String title,
    required bool selected,
    required VoidCallback onTap,
    required List<Widget> details,
  }) => Padding(
    padding: const EdgeInsets.only(bottom: 12),
    child: Semantics(
      button: true, selected: selected,
      child: GestureDetector(
        onTap: generating ? null : onTap,
        child: AnimatedContainer(
          duration: const Duration(milliseconds: 180),
          padding: const EdgeInsets.all(16),
          decoration: P2PGlass.choice(context, 18, selected: selected).copyWith(
            boxShadow: P2PShadows.card,
          ),
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Row(children: [
              Expanded(child: Text(title, style: const TextStyle(
                fontSize: 16, fontWeight: FontWeight.w500, color: _ink))),
              const SizedBox(width: 8),
              Icon(selected ? Icons.radio_button_checked : Icons.radio_button_unchecked,
                size: 20, color: selected ? Theme.of(context).colorScheme.primary : _muted),
            ]),
            const SizedBox(height: 8),
            ...details,
          ]),
        ),
      ),
    ),
  );

  Widget _planCard(int index, Color accent) {
    final recipes = [for (final slot in _meals) options[slot]![index]];
    final macros = MealMacros.total([for (final recipe in recipes) ...recipe.entries]);
    return _choiceCard(
      title: 'Plan ${index + 1}',
      selected: choice == index,
      onTap: () => setState(() => choice = index),
      details: [
        for (var i = 0; i < recipes.length; i++)
          Padding(
            padding: const EdgeInsets.only(bottom: 4),
            child: Text('${_meals[i]} · ${recipes[i].name}', style: _secondary),
          ),
        const SizedBox(height: 8),
        Wrap(spacing: 6, runSpacing: 6, children: [
          for (final label in ['${macros.calories.round()} kcal',
            '${macros.protein.round()}g protein', '${macros.carbs.round()}g carbs',
            '${macros.fats.round()}g fat'])
            Container(
              decoration: BoxDecoration(color: accent.withAlpha(24),
                borderRadius: BorderRadius.circular(20)),
              padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 5),
              child: Text(label, style: const TextStyle(fontSize: 12,
                color: _ink, fontWeight: FontWeight.w400))),
        ]),
      ],
    );
  }

  static const _secondary = TextStyle(
    fontSize: 13, height: 1.35, fontWeight: FontWeight.w400, color: Color(0xFF595F6D));

  Widget _mealCard(String slot, Color accent) {
    final recipe = picks[slot]!;
    final m = MealMacros.total(recipe.entries);
    final actionColor = Color.alphaBlend(Colors.black38, accent);
    return DecoratedBox(
      decoration: P2PGlass.resultCard(context, 18),
      child: Padding(
        padding: const EdgeInsets.fromLTRB(14, 4, 14, 14),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Row(
              children: [
                Icon(slot == 'Breakfast' ? Icons.wb_sunny_outlined : Icons.nightlight_outlined,
                  size: 16, color: actionColor),
                const SizedBox(width: 6),
                Expanded(child: Text(slot, style: _secondary)),
                if (saved.contains(slot))
                  const Text('Saved', style: _secondary)
                else
                  TextButton.icon(
                    style: TextButton.styleFrom(
                      foregroundColor: actionColor,
                      backgroundColor: accent.withAlpha(18),
                      textStyle: const TextStyle(fontSize: 13, fontWeight: FontWeight.w500),
                    ),
                    icon: const Icon(Icons.swap_horiz, size: 17),
                    label: const Text('Swap'),
                    onPressed: busy || generating ? null : () => setState(() {
                      final choices = options[slot]!;
                      picks[slot] = choices[(choices.indexOf(recipe) + 1) % choices.length];
                    }),
                  ),
              ],
            ),
            Text(recipe.name, style: const TextStyle(
              fontSize: 17, color: _ink, fontWeight: FontWeight.w500)),
            const SizedBox(height: 6),
            for (final entry in recipe.entries)
              Padding(
                padding: const EdgeInsets.symmetric(vertical: 3),
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Expanded(flex: 7, child: Text(entry.food.name, style: _secondary)),
                    const SizedBox(width: 8),
                    Flexible(flex: 3, fit: FlexFit.tight, child: Text(
                      _portion(entry), textAlign: TextAlign.end,
                      style: _secondary.copyWith(color: _ink))),
                  ],
                ),
              ),
            const SizedBox(height: 10),
            Container(
              padding: const EdgeInsets.symmetric(vertical: 10),
              decoration: BoxDecoration(
                color: _surface, borderRadius: BorderRadius.circular(12)),
              child: LayoutBuilder(builder: (context, bounds) {
                final columns = bounds.maxWidth >= MediaQuery.textScalerOf(context).scale(12) * 22
                    ? 4 : 2;
                Widget metric(String label, String value) => SizedBox(
                  width: bounds.maxWidth / columns,
                  child: Column(children: [
                    Text(value, style: const TextStyle(
                      fontSize: 14, fontWeight: FontWeight.w500, color: _ink)),
                    Text(label, style: _secondary.copyWith(fontSize: 12)),
                  ]),
                );
                return Wrap(runSpacing: 8, children: [
                  metric('kcal', '${m.calories.round()}'),
                  metric('Protein', '${m.protein.round()}g'),
                  metric('Carbs', '${m.carbs.round()}g'),
                  metric('Fat', '${m.fats.round()}g'),
                ]);
              }),
            ),
            if (existing.contains(slot) && !saved.contains(slot))
              CheckboxListTile(
                contentPadding: EdgeInsets.zero,
                activeColor: accent,
                title: Text('Replace saved ${slot.toLowerCase()}', style: _secondary),
                value: selected.contains(slot),
                onChanged: busy || generating
                    ? null
                    : (value) => setState(() {
                        if (value == true) {
                          selected.add(slot);
                        } else {
                          selected.remove(slot);
                        }
                      }),
              ),
          ],
        ),
      ),
    );
  }

  // Only simplify known catalog measures. Save the original serving multiplier.
  String _portion(MealEntry entry) {
    final serving = entry.food.serving;
    final parts = serving.split(' ');
    const sizes = {'1/2': .5, '1': 1.0, '3': 3.0, '4': 4.0};
    final size = sizes[parts.first];
    if (parts.length != 2 || size == null) return '${entry.quantity} × $serving';
    final amount = size * entry.quantity;
    final number = amount % 1 == 0 ? amount.toInt().toString() : amount.toString();
    final unit = parts.last;
    final plural = amount > 1 && (unit == 'cup' || unit == 'scoop');
    return '$number $unit${plural ? "s" : ""}';
  }
}

import 'package:flutter/material.dart';

class TrainerBodyStats {
  TrainerBodyStats({String? gender, this.heightCm, this.weightKg})
    : gender = labels.containsKey(gender) ? gender : null;

  static const labels = {
    'male': 'Male',
    'female': 'Female',
    'non_binary': 'Non-binary',
    'not_prefer_to_say': 'Prefer not to say',
  };
  String? gender;
  int? heightCm;
  num? weightKg;

  int get inches => heightCm == null ? 68 : (heightCm! / 2.54).round();
  int get pounds => weightKg == null ? 165 : (weightKg! / .45359237).round();
  String get heightLabel => "${inches ~/ 12}′ ${inches % 12}″";
  String get summary => [
    if (gender != null) labels[gender],
    if (heightCm != null) heightLabel,
    if (weightKg != null) '$pounds lbs',
  ].join(' · ');

  void setHeight(double value) => heightCm = (value * 2.54).round();
  void setWeight(double value) =>
      weightKg = (value * .45359237 * 100).round() / 100;

  Map<String, dynamic> toProfile() => {
    if (gender != null) 'gender': gender,
    'height': heightCm ?? (68 * 2.54).round(),
    'weight': weightKg ?? 74.84,
  };
}

class TrainerBodyFields extends StatelessWidget {
  const TrainerBodyFields({
    super.key,
    required this.stats,
    required this.onChanged,
  });
  final TrainerBodyStats stats;
  final VoidCallback onChanged;
  static const orange = Color(0xffff6833),
      gray = Color(0xff697386),
      ink = Color(0xff111827);

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.stretch,
    children: [
      const Text(
        'GENDER',
        style: TextStyle(
          fontWeight: FontWeight.w800,
          letterSpacing: 1.2,
          fontSize: 12,
          color: gray,
        ),
      ),
      const SizedBox(height: 12),
      LayoutBuilder(
        builder: (context, constraints) {
          final single =
              constraints.maxWidth < 245 ||
              MediaQuery.textScalerOf(context).scale(14) > 18;
          return Wrap(
            spacing: 10,
            runSpacing: 10,
            children: [
              for (final item in TrainerBodyStats.labels.entries)
                SizedBox(
                  width: single
                      ? constraints.maxWidth
                      : (constraints.maxWidth - 10) / 2,
                  child: Semantics(
                    selected: stats.gender == item.key,
                    child: OutlinedButton(
                      onPressed: () {
                        stats.gender = item.key;
                        onChanged();
                      },
                      style: OutlinedButton.styleFrom(
                        minimumSize: const Size(0, 48),
                        padding: const EdgeInsets.symmetric(
                          vertical: 12,
                          horizontal: 5,
                        ),
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(17),
                        ),
                        foregroundColor: stats.gender == item.key ? ink : gray,
                        backgroundColor: stats.gender == item.key
                            ? const Color(0xfffff1e9)
                            : Colors.white,
                        side: BorderSide(
                          width: 1.6,
                          color: stats.gender == item.key
                              ? orange
                              : const Color(0xffe5e7eb),
                        ),
                      ),
                      child: Text(
                        item.value,
                        textAlign: TextAlign.center,
                        style: const TextStyle(
                          fontWeight: FontWeight.w700,
                          fontSize: 14,
                        ),
                      ),
                    ),
                  ),
                ),
            ],
          );
        },
      ),
      const SizedBox(height: 20),
      measure(
        'Height',
        stats.heightLabel,
        stats.inches,
        54,
        84,
        'in',
        stats.setHeight,
      ),
      const SizedBox(height: 16),
      measure(
        'Weight',
        '${stats.pounds} lbs',
        stats.pounds,
        90,
        400,
        'lbs',
        stats.setWeight,
      ),
    ],
  );

  Widget measure(
    String name,
    String label,
    int value,
    int min,
    int max,
    String unit,
    ValueChanged<double> change,
  ) {
    final low = value < min ? value : min, high = value > max ? value : max;
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 16),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(19),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Wrap(
            alignment: WrapAlignment.spaceBetween,
            crossAxisAlignment: WrapCrossAlignment.center,
            children: [
              Text(
                name,
                style: const TextStyle(
                  color: gray,
                  fontWeight: FontWeight.w700,
                  fontSize: 15,
                ),
              ),
              Text(
                label,
                style: const TextStyle(
                  color: ink,
                  fontWeight: FontWeight.w800,
                  fontSize: 22,
                ),
              ),
            ],
          ),
          Semantics(
            label: name,
            child: Slider(
              activeColor: orange,
              inactiveColor: const Color(0xfff0e1da),
              min: low.toDouble(),
              max: high.toDouble(),
              divisions: high - low,
              semanticFormatterCallback: (v) => '${v.round()} $unit',
              value: value.toDouble(),
              onChanged: (v) {
                change(v);
                onChanged();
              },
            ),
          ),
          DefaultTextStyle(
            style: const TextStyle(
              color: gray,
              fontWeight: FontWeight.w600,
              fontSize: 14,
            ),
            child: Wrap(
              alignment: WrapAlignment.spaceBetween,
              children: [Text('$low $unit'), Text('$high $unit')],
            ),
          ),
        ],
      ),
    );
  }
}

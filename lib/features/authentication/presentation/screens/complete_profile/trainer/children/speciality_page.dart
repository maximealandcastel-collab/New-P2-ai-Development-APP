part of '../trainer_complete_profile_screen.dart';

Widget _specialty(_TrainerState state, ProfileCompleteController c) {
  const details = {
    'Maintain Physique': (Icons.balance, 'Healthy routines'),
    'Muscle Gain': (Icons.fitness_center, 'Strength and size'),
    'Weight Loss': (Icons.local_fire_department_outlined, 'Sustainable habits'),
    'Nutrition': (Icons.restaurant, 'Food and fuel'),
    'Boxing': (Icons.sports_mma_outlined, 'Technique and conditioning'),
  };
  return Column(
    crossAxisAlignment: CrossAxisAlignment.stretch,
    children: [
      LayoutBuilder(
        builder: (context, box) {
          final single =
              box.maxWidth < 268 ||
              MediaQuery.textScalerOf(context).scale(14) > 19;
          return Wrap(
            spacing: 10,
            runSpacing: 10,
            children: [
              for (final name in HelperData.specialityDisplayOptions)
                Builder(
                  builder: (_) {
                    final selected = c.specialityController.text == name;
                    final detail = details[name];
                    return SizedBox(
                      width:
                          single ||
                              name == HelperData.specialityDisplayOptions.last
                          ? box.maxWidth
                          : (box.maxWidth - 10) / 2,
                      child: Semantics(
                        selected: selected,
                        child: OutlinedButton(
                          style: OutlinedButton.styleFrom(
                            alignment: Alignment.centerLeft,
                            padding: const EdgeInsets.all(14),
                            backgroundColor: selected
                                ? const Color(0xffffeee6)
                                : Colors.white,
                            shape: RoundedRectangleBorder(
                              borderRadius: BorderRadius.circular(18),
                            ),
                            side: BorderSide(
                              width: 1.6,
                              color: selected
                                  ? _orange
                                  : const Color(0xffe4e5e9),
                            ),
                          ),
                          onPressed: () =>
                              state.select(c.specialityController, name),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Row(
                                children: [
                                  Icon(
                                    detail?.$1 ?? Icons.sports,
                                    color: selected ? _orange : _gray,
                                  ),
                                  const Spacer(),
                                  if (selected)
                                    const Icon(
                                      Icons.check_circle,
                                      color: _orange,
                                    ),
                                ],
                              ),
                              const SizedBox(height: 10),
                              Text(
                                name,
                                style: const TextStyle(
                                  color: _ink,
                                  fontWeight: FontWeight.bold,
                                  fontSize: 15,
                                ),
                              ),
                              if (detail != null)
                                Text(
                                  detail.$2,
                                  style: const TextStyle(
                                    color: _gray,
                                    fontSize: 12,
                                  ),
                                ),
                            ],
                          ),
                        ),
                      ),
                    );
                  },
                ),
            ],
          );
        },
      ),
      const SizedBox(height: 24),
      _tags(state),
    ],
  );
}

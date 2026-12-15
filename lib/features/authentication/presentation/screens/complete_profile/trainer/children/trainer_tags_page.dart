part of '../trainer_complete_profile_screen.dart';

Widget _tags(_TrainerState state) => Column(
  crossAxisAlignment: CrossAxisAlignment.stretch,
  children: [
    _entries(state, false),
    Wrap(
      spacing: 6,
      children: [
        for (final tag in [
          'Beginner friendly',
          'Technique',
          'Accountability',
          'Mobility',
          'HIIT',
          'Sports performance',
        ])
          if (!state.tags.any((s) => s.toLowerCase() == tag.toLowerCase()))
            ActionChip(
              backgroundColor: Colors.white,
              label: Text(tag),
              onPressed: state.tags.length >= 5
                  ? null
                  : () => state.toggle(tag),
            ),
      ],
    ),
  ],
);

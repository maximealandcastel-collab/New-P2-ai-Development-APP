part of '../trainer_complete_profile_screen.dart';

Widget _entries(_TrainerState state, bool credential) {
  final list = credential ? state.certs : state.tags;
  return Column(
    crossAxisAlignment: CrossAxisAlignment.stretch,
    children: [
      Text(
        credential ? 'CERTIFICATION' : 'COACHING TAGS  ·  ${list.length}/5',
        style: _label,
      ),
      const SizedBox(height: 10),
      TextField(
        controller: credential ? state.cert : state.tag,
        onSubmitted: (_) => state.add(credential),
        decoration: _field(
          credential ? 'NASM CPT' : 'Add your own tag',
          suffix: IconButton(
            tooltip: credential ? 'Add certification' : 'Add tag',
            color: _orange,
            onPressed: () => state.add(credential),
            icon: const Icon(Icons.add_circle),
          ),
        ),
      ),
      const SizedBox(height: 10),
      Wrap(
        spacing: 6,
        runSpacing: 4,
        children: [
          for (final item in list)
            InputChip(
              label: Text(item),
              backgroundColor: const Color(0xffffede4),
              onDeleted: () => state.remove(list, item),
            ),
        ],
      ),
    ],
  );
}

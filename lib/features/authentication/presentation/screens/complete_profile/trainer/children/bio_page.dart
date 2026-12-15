part of '../trainer_complete_profile_screen.dart';

Widget _intro(ProfileCompleteController c) => Column(
  crossAxisAlignment: CrossAxisAlignment.stretch,
  children: [
    const Text('TRAINER USERNAME', style: _label),
    const SizedBox(height: 10),
    TextFormField(
      controller: c.usernameController,
      textInputAction: TextInputAction.next,
      decoration: _field('coachalex', prefix: '@'),
      validator: (s) => s!.trim().isEmpty ? 'Enter a username' : null,
    ),
    const SizedBox(height: 22),
    const Text('COACHING BIO', style: _label),
    const SizedBox(height: 10),
    TextFormField(
      controller: c.bioController,
      minLines: 4,
      maxLines: 9,
      textCapitalization: TextCapitalization.sentences,
      decoration: _field(
        'I help first-time lifters build strength with short workouts and weekly check-ins.',
      ),
      validator: (s) =>
          s!.trim().isEmpty ? 'Introduce yourself to clients' : null,
    ),
  ],
);

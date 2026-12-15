part of '../trainer_complete_profile_screen.dart';

Widget _nameField(
  String label,
  String hint,
  String autofill,
  TextEditingController controller,
) => Column(
  crossAxisAlignment: CrossAxisAlignment.stretch,
  children: [
    Text(label.toUpperCase(), style: _label),
    const SizedBox(height: 10),
    TextFormField(
      controller: controller,
      autofillHints: [autofill],
      textCapitalization: TextCapitalization.words,
      textInputAction: TextInputAction.next,
      decoration: _field(hint).copyWith(errorMaxLines: 2),
      validator: (value) =>
          (value ?? '').trim().isEmpty ? 'Enter your $label' : null,
    ),
  ],
);

Widget _intro(ProfileCompleteController c) => Column(
  crossAxisAlignment: CrossAxisAlignment.stretch,
  children: [
    LayoutBuilder(
      builder: (context, box) {
        final first = _nameField(
          'first name',
          'Alex',
          AutofillHints.givenName,
          c.trainerFirstName,
        );
        final last = _nameField(
          'last name',
          'Johnson',
          AutofillHints.familyName,
          c.trainerLastName,
        );
        if (box.maxWidth < 285 ||
            MediaQuery.textScalerOf(context).scale(12) > 15) {
          return Column(children: [first, const SizedBox(height: 22), last]);
        }
        return Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Expanded(child: first),
            const SizedBox(width: 12),
            Expanded(child: last),
          ],
        );
      },
    ),
    const SizedBox(height: 22),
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

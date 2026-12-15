part of '../trainer_complete_profile_screen.dart';

Widget _price(
  ProfileCompleteController c,
  List<String> certs,
  List<String> tags,
) => Column(
  crossAxisAlignment: CrossAxisAlignment.stretch,
  children: [
    const Text('MONTHLY PRICE (USD)', style: _label),
    const SizedBox(height: 10),
    TextFormField(
      controller: c.premiumPriceController,
      keyboardType: TextInputType.number,
      inputFormatters: [FilteringTextInputFormatter.digitsOnly],
      decoration: _field(
        '0',
        prefix: r'$ ',
        suffix: const Padding(
          padding: EdgeInsets.all(18),
          child: Text('/ month'),
        ),
      ),
      style: const TextStyle(
        fontSize: 24,
        fontWeight: FontWeight.bold,
        color: _ink,
      ),
      validator: (s) => (int.tryParse(s ?? '') ?? 0) > 0
          ? null
          : 'Enter a whole dollar amount above zero',
    ),
    const SizedBox(height: 24),
    Container(
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(20),
      ),
      padding: const EdgeInsets.all(18),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Text('PROFILE PREVIEW', style: _label),
          const SizedBox(height: 12),
          Text(
            c.trainerFullName.isEmpty
                ? 'Your trainer profile'
                : c.trainerFullName,
            style: const TextStyle(
              color: _ink,
              fontWeight: FontWeight.bold,
              fontSize: 21,
            ),
          ),
          if (c.usernameController.text.trim().isNotEmpty)
            Text(
              '@${c.usernameController.text.trim().replaceFirst(RegExp(r"^@"), "")}',
              style: const TextStyle(color: _gray),
            ),
          Text(
            c.specialityController.text,
            style: const TextStyle(color: _orange, fontWeight: FontWeight.bold),
          ),
          for (final line in [
            certs.join(' · '),
            c.bioController.text,
            tags.join(' · '),
          ])
            if (line.isNotEmpty)
              Padding(
                padding: const EdgeInsets.only(top: 10),
                child: Text(
                  line,
                  style: const TextStyle(color: _gray, height: 1.4),
                ),
              ),
        ],
      ),
    ),
  ],
);

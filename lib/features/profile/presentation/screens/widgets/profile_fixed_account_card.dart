import 'package:pler_to_pler_app/features/settings/presentation/account_surface.dart';
import 'package:pler_to_pler_app/core/themes/brand_colors.dart';
import 'package:flutter/material.dart';
import 'profile_info_row.dart';

class ProfileFixedAccountCard extends StatelessWidget {
  const ProfileFixedAccountCard({
    super.key,
    required this.email,
    this.username,
  });

  final String email;
  final String? username;

  @override
  Widget build(BuildContext context) {
    final hasEmail = email.trim().isNotEmpty;
    final displayUsername = _usernameValue(username);
    final hasUsername = displayUsername != null;

    if (!hasEmail && !hasUsername) {
      return const SizedBox.shrink();
    }

    final b = BrandColors.of(context);
    return AccountPanel(
      child: Column(
        children: [
          Row(
            children: [
              Icon(Icons.lock_outline_rounded, color: b.dark, size: 21),
              const SizedBox(width: 9),
              Expanded(
                child: Text(
                  'Account',
                  style: const TextStyle(
                    fontWeight: FontWeight.w600,
                    fontSize: 18,
                    letterSpacing: -.4,
                  ),
                ),
              ),
              const Text(
                'Read only',
                style: TextStyle(fontSize: 12, color: Color(0xff626875)),
              ),
            ],
          ),
          if (hasEmail)
            ProfileInfoRow(
              label: 'Email',
              value: email.trim(),
              isLast: !hasUsername,
            ),
          if (hasUsername)
            ProfileInfoRow(
              label: 'Username',
              value: '@$displayUsername',
              isLast: true,
            ),
        ],
      ),
    );
  }

  String? _usernameValue(String? raw) {
    final trimmed = raw?.trim();
    if (trimmed == null || trimmed.isEmpty) return null;
    return trimmed.startsWith('@') ? trimmed.substring(1) : trimmed;
  }
}

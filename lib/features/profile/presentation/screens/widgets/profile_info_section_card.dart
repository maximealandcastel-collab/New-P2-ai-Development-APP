import 'package:pler_to_pler_app/features/settings/presentation/account_surface.dart';
import 'package:pler_to_pler_app/core/themes/brand_colors.dart';
import 'package:flutter/material.dart';
import 'profile_info_row.dart';
import 'package:pler_to_pler_app/core/helpers/string_format.dart';

class ProfileInfoSectionCard extends StatelessWidget {
  const ProfileInfoSectionCard({
    super.key,
    required this.title,
    required this.onEdit,
    required this.rows,
  });

  final String title;
  final VoidCallback onEdit;
  final List<ProfileInfoRowData> rows;

  @override
  Widget build(BuildContext context) {
    final b = BrandColors.of(context);
    return AccountPanel(
      child: Column(
        children: [
          Row(
            children: [
              Icon(
                title.startsWith('Fitness')
                    ? Icons.fitness_center_rounded
                    : Icons.person_outline_rounded,
                color: b.dark,
                size: 21,
              ),
              const SizedBox(width: 9),
              Expanded(
                child: Text(
                  title,
                  style: const TextStyle(
                    fontWeight: FontWeight.w600,
                    fontSize: 18,
                    letterSpacing: -.4,
                  ),
                ),
              ),
              TextButton(
                onPressed: onEdit,
                style: TextButton.styleFrom(foregroundColor: b.dark),
                child: const Text('Edit'),
              ),
            ],
          ),
          for (var i = 0; i < rows.length; i++)
            ProfileInfoRow(
              label: rows[i].label,
              value: rows[i].value,
              isLast: i == rows.length - 1,
            ),
        ],
      ),
    );
  }
}

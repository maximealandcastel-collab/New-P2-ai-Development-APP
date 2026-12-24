import 'package:pler_to_pler_app/core/themes/p2p_design_tokens.dart';
import 'package:pler_to_pler_app/core/themes/app_typography.dart';
import 'package:flutter/material.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:pler_to_pler_app/core/helpers/string_format.dart';
import 'package:pler_to_pler_app/features/user/workout/data/models/workout_model.dart';
import 'package:pler_to_pler_app/widgets/widgets.dart';

class WorkoutPlanHeader extends StatelessWidget {
  const WorkoutPlanHeader({super.key, required this.plan});

  final WorkoutAiPlanModel plan;

  @override
  Widget build(BuildContext context) {
    final todayLabel = StringFormat.formatLabel(
      DateTime.now().toString().split(' ').first,
    );

    return Container(
      width: double.infinity,
      padding: EdgeInsets.all(18.r),
      decoration: P2PGlass.reportCard(context, 20.r, tint: .18),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          CustomText(
            text: todayLabel,
            fontSize: 12.sp,
            fontWeight: AppFontWeight.label,
            color: P2PColors.secondaryText,
          ),
          SizedBox(height: 6.h),
          CustomText(
            text: (plan.trainerSpecialty ?? '').isNotEmpty
                ? StringFormat.formatLabel(plan.trainerSpecialty!)
                : 'Workout Plan',
            fontSize: 20.sp,
            fontWeight: AppFontWeight.section,
            color: P2PColors.charcoal,
          ),
          if ((plan.coachNote ?? '').isNotEmpty) ...[
            SizedBox(height: 8.h),
            CustomText(
              text: plan.coachNote!,
              fontSize: 12.sp,
              fontWeight: AppFontWeight.body,
              color: P2PColors.charcoal,
              textAlign: TextAlign.start,
            ),
          ],
        ],
      ),
    );
  }
}

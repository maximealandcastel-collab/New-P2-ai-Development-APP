import 'package:pler_to_pler_app/features/settings/presentation/account_surface.dart';
import 'package:flutter/material.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:pler_to_pler_app/core/themes/app_typography.dart';
import 'package:pler_to_pler_app/core/utils/app_colors.dart';
import 'package:pler_to_pler_app/widgets/widgets.dart';

class PaymentRequestScreen extends StatefulWidget {
  const PaymentRequestScreen({super.key});

  @override
  State<PaymentRequestScreen> createState() => _PaymentRequestScreenState();
}

class _PaymentRequestScreenState extends State<PaymentRequestScreen> {
  final _formKey = GlobalKey<FormState>();
  final _holderController = TextEditingController();
  final _routingController = TextEditingController();
  final _accountController = TextEditingController();
  final _confirmController = TextEditingController();

  @override
  void dispose() {
    _holderController.dispose();
    _routingController.dispose();
    _accountController.dispose();
    _confirmController.dispose();
    super.dispose();
  }

  void _saveDraft() {
    if (!(_formKey.currentState?.validate() ?? false)) return;

    ScaffoldMessenger.of(context).showSnackBar(
      const SnackBar(
        content: Text(
          'Clover onboarding is pending approval. No bank details were sent.',
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return AccountInset(
      child: SliverScaffold(
        appBar: const CustomSliverAppBar(
          title: 'Payout details',
          titleSize: 17,
        ),
        bottomNavigationBar: FilledButton(
          onPressed: _saveDraft,
          style: FilledButton.styleFrom(
            minimumSize: const Size.fromHeight(48),
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(15),
            ),
          ),
          child: const Text('Check details'),
        ),
        bodyList: [
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 4, 16, 100),
            child: Form(
              key: _formKey,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  AccountPanel(
                    child: Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Icon(
                          Icons.schedule_rounded,
                          size: 18,
                          color: Theme.of(context).colorScheme.primary,
                        ),
                        const SizedBox(width: 10),
                        const Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                'Clover approval pending',
                                style: TextStyle(
                                  fontSize: 14,
                                  fontWeight: FontWeight.w500,
                                ),
                              ),
                              SizedBox(height: 4),
                              Text(
                                'You can check the format of your details. Nothing is saved or sent.',
                                style: TextStyle(
                                  fontSize: 13,
                                  height: 1.4,
                                  color: Color(0xff606571),
                                  fontWeight: FontWeight.w400,
                                ),
                              ),
                            ],
                          ),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 16),
                  _buildField(
                    label: 'Account holder’s full name',
                    hint: 'John Doe',
                    controller: _holderController,
                    icon: Icons.person_outline_rounded,
                    validator: (value) => value == null || value.trim().isEmpty
                        ? 'Enter the account holder name'
                        : null,
                  ),
                  SizedBox(height: 13.h),
                  _buildField(
                    label: 'Routing number',
                    hint: '123456789',
                    controller: _routingController,
                    icon: Icons.account_balance_outlined,
                    keyboardType: TextInputType.number,
                    helper: '9-digit routing number for your bank.',
                    validator: (value) {
                      final routing = value?.trim() ?? '';
                      if (routing.isEmpty) return 'Enter the routing number';
                      if (!RegExp(r'^\d{9}$').hasMatch(routing))
                        return 'Routing number must be 9 digits';
                      return null;
                    },
                  ),
                  SizedBox(height: 13.h),
                  _buildField(
                    label: 'Account number',
                    hint: '000123456789',
                    controller: _accountController,
                    icon: Icons.credit_card_outlined,
                    keyboardType: TextInputType.number,

                    validator: (value) => value == null || value.trim().isEmpty
                        ? 'Enter the account number'
                        : null,
                  ),
                  SizedBox(height: 13.h),
                  _buildField(
                    label: 'Confirm account number',
                    hint: 'Re-enter account number',
                    controller: _confirmController,
                    icon: Icons.verified_user_outlined,
                    keyboardType: TextInputType.number,

                    validator: (value) {
                      if (value == null || value.trim().isEmpty)
                        return 'Confirm the account number';
                      if (value.trim() != _accountController.text.trim())
                        return 'Account numbers do not match';
                      return null;
                    },
                  ),
                ],
              ),
            ),
          ).asSliver,
        ],
      ),
    );
  }

  Widget _buildField({
    required String label,
    required String hint,
    required TextEditingController controller,
    required IconData icon,
    required String? Function(dynamic) validator,
    TextInputType? keyboardType,
    String? helper,
  }) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        CustomText(
          text: label,
          fontWeight: AppFontWeight.label,
          fontSize: 13.sp,
          bottom: 5.h,
        ),
        CustomTextField(
          controller: controller,
          hintText: hint,
          prefixIcon: Icon(icon, size: 18.r, color: AppColors.textSecondary),
          keyboardType: keyboardType,
          validator: validator,
        ),
        if (helper != null) ...[
          SizedBox(height: 5.h),
          CustomText(
            text: helper,
            fontSize: 11.sp,
            color: AppColors.textSecondary,
          ),
        ],
      ],
    );
  }
}

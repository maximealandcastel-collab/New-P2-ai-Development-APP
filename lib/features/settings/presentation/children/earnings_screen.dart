import 'package:pler_to_pler_app/features/authentication/presentation/controllers/login_controller.dart';
import 'package:pler_to_pler_app/services/network/api_client.dart';
import 'package:pler_to_pler_app/features/settings/presentation/account_surface.dart';
import 'package:pler_to_pler_app/core/themes/app_typography.dart';
import 'package:flutter/material.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:get/get.dart';
import 'package:pler_to_pler_app/features/settings/presentation/widgets/transation_history_widget.dart';
import 'package:shimmer/shimmer.dart';
import 'package:pler_to_pler_app/core/enums/loading_state.dart';
import 'package:pler_to_pler_app/core/themes/brand_colors.dart';

import 'package:pler_to_pler_app/core/routes/app_routes.dart';
import 'package:pler_to_pler_app/features/settings/presentation/controllers/earnings_controller.dart';
import 'package:pler_to_pler_app/widgets/widgets.dart';

class EarningsScreen extends StatelessWidget {
  const EarningsScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final controller = EarningsController.to;

    return AccountInset(
      child: SliverScaffold(
        refreshEdgeOffset: MediaQuery.heightOf(context) * 0.15,
        onRefresh: controller.refresh,
        paginationList: controller.paymentsList,
        appBar: CustomSliverAppBar(title: 'Earnings', titleSize: 17),
        bodyList: _buildSlivers(context, controller),
      ),
    );
  }

  Future<void> _requestWithdrawal(
    BuildContext context,
    EarningsController controller,
    int availableCents,
  ) async {
    final submitted = await showDialog<bool>(
      context: context,
      barrierDismissible: false,
      builder: (_) => _WithdrawalDialog(availableCents: availableCents),
    );
    if (submitted != true) return;
    if (context.mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Withdrawal request submitted.')),
      );
    }
    await controller.refresh();
  }

  List<Widget> _buildSlivers(
    BuildContext context,
    EarningsController controller,
  ) => [
    Obx(() {
      final earningsData = controller.earnings?.data;

      final availableRaw = earningsData?.formatted?.availableBalance ?? '—';
      final availableStr = availableRaw.replaceAll('\$', '').trim();

      final pendingRaw = earningsData?.formatted?.pendingWithdrawal ?? '—';
      final pendingStr = pendingRaw.replaceAll('\$', '').trim();

      final isTrainer = LoginController.to.isTrainer();
      final availableCents = earningsData?.availableBalanceCents ?? 0;

      return BalancePanel(
        available: availableStr,
        pending: pendingStr,
        onAddBankAccount: isTrainer
            ? () => Get.toNamed(AppRoute.paymentRequestScreen)
            : null,
        onWithdraw: isTrainer && availableCents > 0 &&
                (earningsData?.pendingWithdrawalCents ?? 0) == 0
            ? () => _requestWithdrawal(context, controller, availableCents)
            : null,
        showWithdraw: isTrainer,
      );
    }).asSliver,
    CustomText(
      left: 16.w,
      bottom: 4.h,
      textAlign: TextAlign.start,
      text: 'Transaction history',
      fontWeight: AppFontWeight.label,
      fontSize: 15.sp,
    ).asSliver,
    Obx(() {
      final payments = controller.payments;

      if (controller.isFirstTimePaymentsLoad.value &&
          (controller.paymentsState == LoadingState.initial ||
              controller.paymentsState == LoadingState.loading)) {
        return SliverPadding(
          padding: EdgeInsets.symmetric(horizontal: 16.w),
          sliver: SliverList(
            delegate: SliverChildBuilderDelegate(
              (context, index) => const TransactionHistoryShimmer(),
              childCount: 5,
            ),
          ),
        );
      }

      switch (controller.paymentsState) {
        case LoadingState.initial:
        case LoadingState.loading:
          if (payments.isEmpty) {
            return SliverPadding(
              padding: EdgeInsets.symmetric(horizontal: 16.w),
              sliver: SliverList(
                delegate: SliverChildBuilderDelegate(
                  (context, index) => const TransactionHistoryShimmer(),
                  childCount: 5,
                ),
              ),
            );
          }
          break;
        case LoadingState.offline:
        case LoadingState.error:
          if (payments.isEmpty) {
            return SliverPadding(
              padding: EdgeInsets.fromLTRB(16.w, 8.h, 16.w, 16.h),
              sliver: SliverToBoxAdapter(
                child: LedgerNotice(
                  icon: Icons.cloud_off_outlined,
                  message: 'Failed to load transaction history.',
                  onRefresh: () => controller.refresh(),
                ),
              ),
            );
          }
          break;
        case LoadingState.loaded:
          if (payments.isEmpty) {
            return SliverPadding(
              padding: EdgeInsets.fromLTRB(16.w, 8.h, 16.w, 16.h),
              sliver: SliverToBoxAdapter(
                child: LedgerNotice(
                  icon: Icons.account_balance_wallet_outlined,
                  message: 'No transactions yet',
                  hint: 'Payments and withdrawals will appear here.',
                  onRefresh: () => controller.refresh(),
                ),
              ),
            );
          }
          break;
      }

      return SliverPadding(
        padding: EdgeInsets.symmetric(horizontal: 16.w),
        sliver: SliverList(
          delegate: SliverChildBuilderDelegate((context, index) {
            final transaction = payments[index];
            return TransationHistoryWidget(transaction: transaction);
          }, childCount: payments.length),
        ),
      );
    }),
    PaginationLoaderSliver(controller: controller),
    SizedBox(height: 120.h).asSliver,
  ];
}

class TransactionHistoryShimmer extends StatelessWidget {
  const TransactionHistoryShimmer({super.key});

  @override
  Widget build(BuildContext context) {
    return Shimmer.fromColors(
      baseColor: Colors.grey[300]!,
      highlightColor: Colors.grey[100]!,
      child: CustomContainer(
        marginTop: 8.h,
        radiusAll: 16.r,
        color: Colors.white,
        paddingHorizontal: 12.w,
        child: ListTile(
          leading: Container(
            width: 32.w,
            height: 32.h,
            decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(16.r),
            ),
          ),
          contentPadding: EdgeInsets.zero,
          title: Container(
            width: 120.w,
            height: 16.h,
            decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(4.r),
            ),
          ),
          subtitle: Padding(
            padding: EdgeInsets.only(top: 4.h),
            child: Container(
              width: 80.w,
              height: 12.h,
              decoration: BoxDecoration(
                color: Colors.white,
                borderRadius: BorderRadius.circular(4.r),
              ),
            ),
          ),
          trailing: Container(
            width: 60.w,
            height: 16.h,
            decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(4.r),
            ),
          ),
        ),
      ),
    );
  }
}

class BalancePanel extends StatelessWidget {
  const BalancePanel({
    super.key,
    required this.available,
    required this.pending,
    this.onAddBankAccount,
    this.onWithdraw,
    this.showWithdraw = false,
  });
  final String available, pending;
  final VoidCallback? onAddBankAccount;
  final VoidCallback? onWithdraw;
  final bool showWithdraw;
  @override
  Widget build(BuildContext context) {
    final b = BrandColors.of(context);
    return Container(
      margin: const EdgeInsets.fromLTRB(16, 4, 16, 18),
      padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 14),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(18),
        gradient: LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [
            const Color(0xff151720),
            const Color(0xff21222a),
            b.headerStart,
          ],
        ),
      ),
      child: DefaultTextStyle(
        style: const TextStyle(
          color: Colors.white,
          fontSize: 13,
          fontWeight: FontWeight.w400,
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                const Expanded(child: Text('Available balance')),
                Icon(
                  Icons.account_balance_wallet_outlined,
                  size: 18,
                  color: b.light,
                ),
              ],
            ),
            const SizedBox(height: 5),
            FittedBox(
              fit: BoxFit.scaleDown,
              child: Text.rich(
                TextSpan(
                  text: available,
                  style: const TextStyle(
                    fontSize: 28,
                    fontWeight: FontWeight.w400,
                    letterSpacing: -.6,
                  ),
                  children: const [
                    TextSpan(
                      text: '  USD',
                      style: TextStyle(
                        fontSize: 13,
                        letterSpacing: .4,
                        color: Colors.white70,
                      ),
                    ),
                  ],
                ),
              ),
            ),
            const Divider(height: 20, color: Colors.white24),
            Wrap(
              spacing: 12,
              runSpacing: 6,
              children: [
                const Text('Pending', style: TextStyle(color: Colors.white70)),
                Text('$pending USD'),
              ],
            ),
            if (showWithdraw) ...[
              const SizedBox(height: 8),
              FilledButton(
                onPressed: onWithdraw,
                child: const Text('Withdraw amount'),
              ),
            ],
            if (onAddBankAccount != null) ...[
              const SizedBox(height: 8),
              OutlinedButton.icon(
                onPressed: onAddBankAccount,
                style: OutlinedButton.styleFrom(
                  foregroundColor: Colors.white,
                  side: const BorderSide(color: Colors.white38),
                ),
                icon: const Icon(Icons.add_rounded, size: 18),
                label: const Text('Add bank account'),
              ),
            ],
          ],
        ),
      ),
    );
  }
}


class _WithdrawalDialog extends StatefulWidget {
  const _WithdrawalDialog({required this.availableCents});

  final int availableCents;

  @override
  State<_WithdrawalDialog> createState() => _WithdrawalDialogState();
}

class _WithdrawalDialogState extends State<_WithdrawalDialog> {
  final _form = GlobalKey<FormState>();
  final _amount = TextEditingController();
  final _email = TextEditingController();
  String _method = 'paypal';
  bool _submitting = false;
  String? _error;

  @override
  void dispose() {
    _amount.dispose();
    _email.dispose();
    super.dispose();
  }

  int? _parseCents(String value) {
    final match = RegExp(r'^(\d{1,12})(?:\.(\d{1,2}))?$').firstMatch(value.trim());
    if (match == null) return null;
    final dollars = int.parse(match.group(1)!);
    final cents = int.parse((match.group(2) ?? '').padRight(2, '0'));
    return dollars * 100 + cents;
  }

  Future<void> _submit() async {
    if (_submitting || !(_form.currentState?.validate() ?? false)) return;
    setState(() {
      _submitting = true;
      _error = null;
    });
    try {
      final response = await ApiClient.postData('/withdrawal', {
        'requestedAmountCents': _parseCents(_amount.text)!,
        'withdrawalMethod': _method,
        'paymentEmail': _email.text.trim(),
      });
      if (!mounted) return;
      final body = response.body;
      if (response.statusCode == 201 && body is Map && body['success'] == true) {
        Navigator.of(context).pop(true);
        return;
      }
      setState(() => _error = body is Map && body['message'] is String
          ? body['message'] as String
          : 'Unable to submit the withdrawal request.');
    } catch (_) {
      if (mounted) {
        setState(() => _error = 'Could not confirm submission. Refresh Earnings before trying again.');
      }
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final available = (widget.availableCents / 100).toStringAsFixed(2);
    return PopScope(
      canPop: !_submitting,
      child: AlertDialog(
        title: const Text('Withdraw earnings'),
        content: Form(
          key: _form,
          child: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('Available: \$$available USD'),
                const SizedBox(height: 12),
                TextFormField(
                  controller: _amount,
                  enabled: !_submitting,
                  keyboardType: const TextInputType.numberWithOptions(decimal: true),
                  decoration: const InputDecoration(labelText: 'Amount (USD)'),
                  validator: (value) {
                    final cents = _parseCents(value ?? '');
                    if (cents == null || cents <= 0) return 'Enter a valid amount.';
                    if (cents > widget.availableCents) return 'Amount exceeds available earnings.';
                    return null;
                  },
                ),
                const SizedBox(height: 12),
                DropdownButtonFormField<String>(
                  initialValue: _method,
                  decoration: const InputDecoration(labelText: 'Payout method'),
                  items: const [
                    DropdownMenuItem(value: 'paypal', child: Text('PayPal')),
                    DropdownMenuItem(value: 'bank_transfer', child: Text('Bank transfer')),
                  ],
                  onChanged: _submitting ? null : (value) => setState(() => _method = value!),
                ),
                if (_method == 'bank_transfer')
                  const Text('Use your contact email. Bank details must be verified separately.'),
                TextFormField(
                  controller: _email,
                  enabled: !_submitting,
                  keyboardType: TextInputType.emailAddress,
                  decoration: InputDecoration(labelText: _method == 'paypal' ? 'PayPal email' : 'Payout contact email'),
                  validator: (value) => RegExp(r'^[^\s@]+@[^\s@]+\.[^\s@]+$')
                          .hasMatch(value?.trim() ?? '')
                      ? null
                      : 'Enter a valid email address.',
                ),
                if (_error != null) ...[
                  const SizedBox(height: 12),
                  Text(_error!, style: TextStyle(color: Theme.of(context).colorScheme.error)),
                ],
              ],
            ),
          ),
        ),
        actions: [
          TextButton(
            onPressed: _submitting ? null : () => Navigator.of(context).pop(),
            child: const Text('Cancel'),
          ),
          FilledButton(
            onPressed: _submitting ? null : _submit,
            child: Text(_submitting ? 'Submitting…' : 'Request withdrawal'),
          ),
        ],
      ),
    );
  }
}

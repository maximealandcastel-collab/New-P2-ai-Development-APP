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
        bottomNavigationBar: Padding(
          padding: EdgeInsets.zero,
          child: FilledButton.icon(
            style: FilledButton.styleFrom(
              backgroundColor: BrandColors.of(context).primary,
              foregroundColor: BrandColors.of(context).onPrimary,
              minimumSize: const Size.fromHeight(48),
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(15),
              ),
            ),
            onPressed: () => Get.toNamed(AppRoute.paymentRequestScreen),
            icon: const Icon(Icons.north_east_rounded, size: 18),
            label: const Text('Payout details'),
          ),
        ),
      ),
    );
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

      return BalancePanel(available: availableStr, pending: pendingStr);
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
  });
  final String available, pending;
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
          ],
        ),
      ),
    );
  }
}

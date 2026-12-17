import 'package:pler_to_pler_app/features/settings/presentation/account_surface.dart';
import 'package:flutter/material.dart';
import 'package:get/get.dart';
import 'package:pler_to_pler_app/core/enums/loading_state.dart';
import 'package:pler_to_pler_app/features/settings/presentation/controllers/invoices_controller.dart';
import 'package:pler_to_pler_app/features/settings/presentation/widgets/invoice_card_shimmer.dart';
import 'package:pler_to_pler_app/features/settings/presentation/widgets/invoice_card_widget.dart';
import 'package:pler_to_pler_app/widgets/widgets.dart';

class InvoicesScreen extends StatelessWidget {
  const InvoicesScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final controller = InvoicesController.to;

    return AccountInset(
      child: SliverScaffold(
        refreshEdgeOffset: MediaQuery.sizeOf(context).height * 0.16,
        onRefresh: controller.refresh,
        paginationList: controller.invoicesList,
        appBar: CustomSliverAppBar(
          titleWidget: _title(),
          leading: _back(),
          backgroundColor: Colors.white,
          pinned: true,
          bottom: PreferredSize(
            preferredSize: const Size.fromHeight(64),
            child: Obx(
              () => _filters(controller.selectedTab, controller.onTabSelected),
            ),
          ),
        ),
        bodyList: [
          Obx(() => _buildInvoiceList(controller)),
          PaginationLoaderSliver(controller: controller),
          SizedBox(height: 32).asSliver,
        ],
      ),
    );
  }

  Widget _buildInvoiceList(InvoicesController controller) {
    switch (controller.loadingState) {
      case LoadingState.initial:
      case LoadingState.loading:
        return SliverPadding(
          padding: EdgeInsets.symmetric(horizontal: 10),
          sliver: SliverList(
            delegate: SliverChildBuilderDelegate(
              (context, index) => const InvoiceCardShimmer(),
              childCount: 5,
            ),
          ),
        );
      case LoadingState.offline:
      case LoadingState.error:
        return SliverPadding(
          padding: EdgeInsets.fromLTRB(10, 8, 10, 16),
          sliver: SliverToBoxAdapter(
            child: _notice(
              icon: Icons.cloud_off_outlined,
              message: 'Invoices unavailable',
              hint: 'Check your connection and try again.',
              onRefresh: controller.refresh,
            ),
          ),
        );
      case LoadingState.loaded:
        if (controller.invoices.isEmpty) {
          return SliverPadding(
            padding: EdgeInsets.fromLTRB(10, 8, 10, 16),
            sliver: SliverToBoxAdapter(
              child: _notice(
                icon: Icons.receipt_long_outlined,
                hint: controller.selectedTab == 0
                    ? 'Your first invoice will appear here.'
                    : 'Select All to see every invoice.',
                message: _emptyMessage(controller.selectedTab),
                onRefresh: controller.refresh,
              ),
            ),
          );
        }

        return SliverPadding(
          padding: EdgeInsets.symmetric(horizontal: 10),
          sliver: SliverList.builder(
            itemCount: controller.invoices.length,
            itemBuilder: (context, index) {
              final invoice = controller.invoices[index];
              return Padding(
                padding: const EdgeInsets.only(bottom: 3),
                child: InvoiceCardWidget(
                  invoice: invoice,
                  onTap: () => controller.onInvoiceTap(invoice),
                ),
              );
            },
          ),
        );
    }
  }

  String _emptyMessage(int selectedTab) {
    switch (selectedTab) {
      case 1:
        return 'No invoices received';
      case 2:
        return 'No pending invoices';
      default:
        return 'No invoices yet';
    }
  }
}

const _ink = Color(0xff141621),
    _orange = Color(0xffff7800),
    _muted = Color(0xff535763);
TextStyle _type(double size, {bool bold = false, Color color = _ink}) =>
    TextStyle(
      inherit: false,
      fontFamily: 'P2PIntro',
      fontSize: size,
      height: 1.25,
      letterSpacing: -.25,
      fontWeight: bold ? FontWeight.w700 : FontWeight.w400,
      color: color,
    );
Widget _title() => Text('Invoices', style: _type(21, bold: true));
Widget _back() => IconButton(
  tooltip: 'Back',
  onPressed: () => Get.back(),
  icon: Container(
    width: 34,
    height: 34,
    decoration: BoxDecoration(
      shape: BoxShape.circle,
      border: Border.all(color: _ink),
    ),
    child: const Icon(
      Icons.arrow_back_ios_new_rounded,
      size: 19,
      color: _orange,
    ),
  ),
);
Widget _outline(Widget child, double radius) => Container(
  padding: const EdgeInsets.all(1),
  decoration: BoxDecoration(
    gradient: const LinearGradient(colors: [_ink, _orange]),
    borderRadius: BorderRadius.circular(radius),
    boxShadow: const [
      BoxShadow(color: Color(0x09000000), blurRadius: 12, offset: Offset(0, 4)),
    ],
  ),
  child: Material(
    color: Colors.white,
    borderRadius: BorderRadius.circular(radius - 1),
    clipBehavior: Clip.antiAlias,
    child: child,
  ),
);
const _labels = ['All', 'Received', 'Pending'];
Widget _filters(int selected, ValueChanged<int> select) => Padding(
  padding: const EdgeInsets.fromLTRB(10, 4, 10, 8),
  child: _outline(
    Padding(
      padding: const EdgeInsets.all(3),
      child: SizedBox(
        height: 44,
        child: Stack(
          children: [
            AnimatedAlign(
              alignment: AlignmentDirectional(selected - 1.0, 0),
              duration: const Duration(milliseconds: 190),
              curve: Curves.easeOutCubic,
              child: FractionallySizedBox(
                widthFactor: 1 / 3,
                heightFactor: 1,
                child: DecoratedBox(
                  decoration: BoxDecoration(
                    color: _orange,
                    borderRadius: BorderRadius.circular(24),
                  ),
                ),
              ),
            ),
            Row(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                for (int i = 0; i < 3; i++)
                  Expanded(
                    child: Semantics(
                      selected: selected == i,
                      button: true,
                      child: GestureDetector(
                        behavior: HitTestBehavior.opaque,
                        onTap: () => select(i),
                        child: Padding(
                          padding: const EdgeInsets.symmetric(horizontal: 6),
                          child: Center(
                            child: FittedBox(
                              fit: BoxFit.scaleDown,
                              child: Text(
                                _labels[i],
                                style: _type(
                                  14,
                                  bold: selected == i,
                                  color: selected == i ? _ink : _muted,
                                ),
                              ),
                            ),
                          ),
                        ),
                      ),
                    ),
                  ),
              ],
            ),
          ],
        ),
      ),
    ),
    28,
  ),
);
Widget _notice({
  required IconData icon,
  required String message,
  required String hint,
  required VoidCallback onRefresh,
}) => _outline(
  Padding(
    padding: const EdgeInsets.symmetric(vertical: 26, horizontal: 16),
    child: Column(
      children: [
        Container(
          width: 64,
          height: 64,
          decoration: BoxDecoration(
            color: const Color(0xfffff2e6),
            borderRadius: BorderRadius.circular(20),
          ),
          child: Icon(icon, color: _orange, size: 34),
        ),
        const SizedBox(height: 16),
        Text(
          message,
          textAlign: TextAlign.center,
          style: _type(18, bold: true),
        ),
        const SizedBox(height: 6),
        Text(
          hint,
          textAlign: TextAlign.center,
          style: _type(14, color: _muted),
        ),
        const SizedBox(height: 16),
        OutlinedButton.icon(
          style: OutlinedButton.styleFrom(
            minimumSize: const Size(136, 44),
            side: const BorderSide(color: _orange),
            foregroundColor: const Color(0xffb64900),
          ),
          onPressed: onRefresh,
          icon: const Icon(Icons.refresh_rounded, size: 20),
          label: Text(
            'Refresh',
            style: _type(14, bold: true, color: const Color(0xffb64900)),
          ),
        ),
      ],
    ),
  ),
  18,
);

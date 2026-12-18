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
    _orange = Color(0xffee6700),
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

Widget _title() => Text('Invoices', style: _type(20, bold: true));
Widget _back() => IconButton(
  tooltip: 'Back',
  onPressed: () => Get.back(),
  icon: const Icon(Icons.arrow_back_ios_new_rounded, size: 20, color: _ink),
);
const _labels = ['All', 'Received', 'Pending'];
Widget _filters(int selected, ValueChanged<int> select) => Padding(
  padding: const EdgeInsets.fromLTRB(14, 4, 14, 8),
  child: SizedBox(
    height: 52,
    child: Stack(
      children: [
        const Positioned(
          left: 0,
          right: 0,
          bottom: 0,
          child: Divider(height: 1, color: Color(0xffe6e6e6)),
        ),
        AnimatedAlign(
          alignment: AlignmentDirectional(selected - 1.0, 1),
          duration: const Duration(milliseconds: 200),
          curve: Curves.easeOutCubic,
          child: const FractionallySizedBox(
            widthFactor: 1 / 3,
            child: DecoratedBox(
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  colors: [Color(0xffffb76a), Color(0xfff47216)],
                ),
              ),
              child: SizedBox(height: 2.5),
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
                  child: InkWell(
                    onTap: () => select(i),
                    child: Center(
                      child: FittedBox(
                        fit: BoxFit.scaleDown,
                        child: Text(
                          _labels[i],
                          style: _type(
                            14,
                            bold: i == selected,
                            color: i == selected ? _ink : _muted,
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
);

class _InvoiceMesh extends CustomPainter {
  const _InvoiceMesh();
  @override
  void paint(Canvas canvas, Size size) {
    final w = size.width, h = size.height;
    final rect = Offset.zero & size;
    canvas.drawRect(rect, Paint()..color = const Color(0xfffffaf5));
    canvas.drawRect(
      rect,
      Paint()
        ..shader = const RadialGradient(
          center: Alignment(1.03, -.65),
          radius: 1.12,
          colors: [Color(0xffff7800), Color(0xffffba70), Color(0x00ffffff)],
          stops: [0, .32, 1],
        ).createShader(rect),
    );
    final pen = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = .65
      ..shader = const LinearGradient(
        colors: [Color(0x00ff8b3a), Color(0xeefa7500), Color(0xcaffffff)],
      ).createShader(Rect.fromLTWH(w * .38, 0, w * .62, h));
    for (int i = 0; i <= 30; i++) {
      final t = i / 30;
      canvas.drawPath(
        Path()
          ..moveTo(w * .35, h * (1.14 + t * .24))
          ..cubicTo(
            w * (.81 + t * .25),
            h * (1.15 - t * .58),
            w * (.60 + t * .32),
            h * (.13 + t * .38),
            w * 1.12,
            h * (-.1 + t * .92),
          ),
        pen,
      );
    }
    canvas.drawRRect(
      RRect.fromRectAndRadius(rect.deflate(.5), const Radius.circular(17.5)),
      Paint()
        ..style = PaintingStyle.stroke
        ..color = const Color(0x40ff8b3a),
    );
  }

  @override
  bool shouldRepaint(_InvoiceMesh oldDelegate) => false;
}

Widget _notice({
  required IconData icon,
  required String message,
  required String hint,
  required VoidCallback onRefresh,
}) => Padding(
  padding: const EdgeInsets.symmetric(horizontal: 4),
  child: ClipRRect(
    borderRadius: BorderRadius.circular(18),
    child: CustomPaint(
      painter: const _InvoiceMesh(),
      child: Padding(
        padding: const EdgeInsets.fromLTRB(22, 24, 22, 20),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Icon(icon, size: 28, color: _orange),
            const SizedBox(height: 24),
            Text(message, style: _type(20, bold: true, color: _ink)),
            const SizedBox(height: 6),
            Text(hint, style: _type(13.5, color: const Color(0xff484348))),
            const SizedBox(height: 20),
            TextButton.icon(
              style: TextButton.styleFrom(
                backgroundColor: const Color(0xffbe4900),
                foregroundColor: Colors.white,
                minimumSize: const Size(114, 44),
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(11),
                ),
              ),
              onPressed: onRefresh,
              icon: const Icon(Icons.refresh_rounded, size: 18),
              label: Text('Refresh', style: _type(13.5, color: Colors.white)),
            ),
          ],
        ),
      ),
    ),
  ),
);

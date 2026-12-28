import 'package:pler_to_pler_app/core/themes/p2p_design_tokens.dart';
import 'package:share_plus/share_plus.dart';
import 'package:intl/intl.dart';
import 'package:pler_to_pler_app/features/marketplace/data/marketplace_service.dart';
import 'package:pler_to_pler_app/features/marketplace/data/marketplace_models.dart';
import 'package:pler_to_pler_app/features/marketplace/presentation/marketplace_booking_detail_screen.dart';
import 'package:pler_to_pler_app/widgets/pearl_scaffold.dart';
import 'package:flutter/material.dart';
import 'package:pler_to_pler_app/core/services/tenant_brand_service.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:get/get.dart';
import '../../../../../core/themes/app_typography.dart';
import '../../../../../features/bottom_nav_bar/data/models/nav_item_model.dart';
import '../../../../../features/bottom_nav_bar/presentation/controller/bottom_nav_bar_controller.dart';
import '../../../../../widgets/custom_scaffold.dart';
import '../../../../../services/api_urls.dart';
import '../../../../../services/network/api_client.dart';
import '../../../../common/notification/presentation/screen/notification_screen.dart';
import '../../../../profile/presentation/controllers/profile_controller.dart';
import '../widgets/client_card_widget.dart';
import 'chat_screen.dart';
import 'clients_details_screen.dart';

class ClientsScreen extends StatefulWidget {
  const ClientsScreen({super.key});

  @override
  State<ClientsScreen> createState() => _ClientsScreenState();
}

class _ClientsScreenState extends State<ClientsScreen> {
  final TextEditingController searchController = TextEditingController();
  late Future<BookingList> _schedule;
  int selectedTab = 0;
  List<Map<String, String>> activeClients = [];
  List<Map<String, String>> pendingClients = [];
  bool isLoading = true;
  String? loadError;

  Color get _orange => TenantBrandService.to.primaryColor;
  static const _ink = Color(0xFF17181B);
  static const _muted = Color(0xFF737780);
  static const _line = Color(0xFFE8E9EC);

  @override
  void initState() {
    super.initState();
    _loadClients();
  }

  @override
  void dispose() {
    searchController.dispose();
    super.dispose();
  }

  Future<void> _loadClients() async {
    if (mounted) {
      setState(() {
        _schedule = MarketplaceService.instance.bookings();
        isLoading = true;
        loadError = null;
      });
    }

    try {
    final results = await Future.wait([
      ApiClient.getData(ApiUrls.trainerClients),
      ApiClient.getData('/trainer-request/incoming?limit=100'),
    ]);
    if (!mounted) return;

    final activeResponse = results[0];
    final pendingResponse = results[1];
    final activeData =
        activeResponse.body is Map ? activeResponse.body['data'] : null;
    final pendingData =
        pendingResponse.body is Map ? pendingResponse.body['data'] : null;

    if (activeResponse.statusCode == 200 && activeData is List) {
      activeClients =
          activeData.whereType<Map>().map(_mapActiveClient).toList();
    }
    if (pendingResponse.statusCode == 200 && pendingData is List) {
      pendingClients =
          pendingData.whereType<Map>().map(_mapPendingClient).toList();
    }

    setState(() {
      isLoading = false;
      if (activeResponse.statusCode != 200 ||
          (pendingResponse.statusCode != 200 &&
              pendingResponse.statusCode != 404)) {
        loadError = 'Client data could not be refreshed.';
      }
    });
    } catch (_) {
      if (mounted) setState(() {
        isLoading = false;
        loadError = 'Client data could not be refreshed.';
      });
    }
  }

  Map<String, String> _mapActiveClient(Map raw) {
    return {
      'joinedAt': '${raw['joinedAt'] ?? ''}',
      'id': '${raw['id'] ?? ''}',
      'name': '${raw['name'] ?? 'Unnamed client'}',
      'subtitle': raw['joinedAt'] == null
          ? 'Active client'
          : 'Active since ${_dateLabel('${raw['joinedAt']}')}',
      'profilePicture': '${raw['profilePicture'] ?? ''}',
      'condition': '',
      'insight': '',
      'message': '',
      'isPending': 'false',
    };
  }

  Map<String, String> _mapPendingClient(Map raw) {
    final user = raw['userId'] is Map ? Map.from(raw['userId']) : const {};
    final fullName =
        '${user['firstName'] ?? ''} ${user['lastName'] ?? ''}'.trim();
    return {
      'id': '${user['_id'] ?? ''}',
      'requestId': '${raw['_id'] ?? ''}',
      'name': '${user['fullName'] ?? fullName}'.trim().isEmpty
          ? 'Unnamed client'
          : '${user['fullName'] ?? fullName}'.trim(),
      'subtitle': 'Pending client',
      'pendingSubtitle': 'Pending client',
      'profilePicture': '${user['profilePicture'] ?? ''}',
      'condition': '${user['primaryGoal'] ?? ''}',
      'insight': '',
      'message': '${raw['note'] ?? ''}',
      'isPending': 'true',
    };
  }

  String _dateLabel(String value) {
    final parsed = DateTime.tryParse(value);
    if (parsed == null) return value.split('T').first;
    return '${parsed.month}/${parsed.day}/${parsed.year}';
  }

  List<Map<String, String>> get _visibleClients {
    final clients = selectedTab == 1 ? pendingClients : activeClients;
    final search = searchController.text.trim().toLowerCase();
    if (search.isEmpty) return clients;
    return clients
        .where(
          (client) =>
              (client['name'] ?? '').toLowerCase().contains(search) ||
              (client['condition'] ?? '').toLowerCase().contains(search),
        )
        .toList();
  }

  @override
  Widget build(BuildContext context) {
    return CustomScaffold(
      secondaryArc: PearlArc.middleRight,
      paddingSide: 0,
      body: RefreshIndicator(
        onRefresh: _loadClients,
        child: ListView(
          physics: const AlwaysScrollableScrollPhysics(),
          padding: EdgeInsets.fromLTRB(18.w, 14, 18.w, 128),
          children: [
            Text('TRAINER WORKSPACE', style: TextStyle(color: _orange,
                fontSize: 12, letterSpacing: 1.6, fontWeight: FontWeight.w600)),
            Row(children: [
              const Expanded(child: Text('My clients', style: TextStyle(
                  fontSize: 29, fontWeight: FontWeight.w400, color: _ink))),
              IconButton(tooltip: 'Notifications', icon: const Icon(Icons.notifications_none),
                  onPressed: () => Get.to(() => NotificationsScreen())),
            ]),
            const SizedBox(height: 12),
            Builder(builder: (anchor) => DecoratedBox(
              decoration: BoxDecoration(
                gradient: LinearGradient(colors: [Color.alphaBlend(Colors.black.withOpacity(.77), _orange), _orange]),
                borderRadius: BorderRadius.circular(30),
              ),
              child: TextButton.icon(
                style: TextButton.styleFrom(foregroundColor: Colors.white, minimumSize: const Size(0, 52)),
                icon: const Icon(Icons.add), label: const Text('Invite client'),
                onPressed: () => _invite(anchor),
              ),
            )),
            const SizedBox(height: 18),
            if (!isLoading && loadError == null)
              Card(elevation: 1, shadowColor: Colors.black12, color: Colors.white,
                margin: EdgeInsets.zero,
                child: Padding(padding: const EdgeInsets.symmetric(vertical: 18),
                  child: Row(children: [
                    _metric(Icons.people_outline, activeClients.length, 'Active clients'),
                    const SizedBox(height: 36, child: VerticalDivider()),
                    _metric(Icons.star_outline, activeClients.where((client) {
                      final joined = DateTime.tryParse(client['joinedAt'] ?? '');
                      final now = DateTime.now();
                      return joined != null && !joined.isAfter(now) &&
                          joined.isAfter(now.subtract(const Duration(days: 7)));
                    }).length, 'New this week'),
                  ]))),
            const SizedBox(height: 22),
            const Text('Today’s schedule', style: TextStyle(fontSize: 20, fontWeight: FontWeight.w500)),
            FutureBuilder<BookingList>(
              future: _schedule,
              builder: (context, snapshot) {
                if (snapshot.hasError) {
                  return TextButton(onPressed: _loadClients, child: const Text('Retry schedule'));
                }
                if (!snapshot.hasData) return const LinearProgressIndicator();
                final today = snapshot.data!.bookings.where((b) => b.isTrainer &&
                    DateUtils.isSameDay(b.startsAt.toLocal(), DateTime.now()) &&
                    const ['confirmed','en_route','in_progress','completed'].contains(b.status)).toList()
                  ..sort((a,b) => a.startsAt.compareTo(b.startsAt));
                return Card(color: Colors.white, elevation: 0, margin: const EdgeInsets.only(top: 10),
                  child: Column(children: [
                    if (today.isEmpty) const ListTile(title: Text('No sessions scheduled today.')),
                    for (final b in today)
                      ListTile(
                        leading: CircleAvatar(backgroundColor: _orange.withOpacity(.1),
                          child: Icon(Icons.person_outline, color: _orange)),
                        title: Text(DateFormat.jm().format(b.startsAt.toLocal())),
                        subtitle: Text(b.customerName),
                        trailing: const Icon(Icons.chevron_right),
                        onTap: () async {
                          await Get.to(() => MarketplaceBookingDetailScreen(bookingId: b.id, initial: b));
                          if (mounted) await _loadClients();
                        },
                      ),
                  ]));
              },
            ),
            const SizedBox(height: 20),
            if (BottomNavBarController.to.indexOfTab(NavItemId.messages) >= 0)
              Card(color: Colors.white, elevation: 0, margin: const EdgeInsets.only(bottom: 20),
                child: ListTile(
                  leading: Icon(Icons.chat_bubble_outline, color: _orange),
                  title: const Text('Client check-ins'),
                  subtitle: const Text('Review messages'),
                  trailing: const Icon(Icons.chevron_right),
                  onTap: () {
                    final nav = BottomNavBarController.to;
                    final index = nav.indexOfTab(NavItemId.messages);
                    if (index >= 0) nav.onChange(index);
                  },
                )),
            const Text('Client roster', style: TextStyle(fontSize: 20, fontWeight: FontWeight.w500)),
            const SizedBox(height: 12),
            _buildSearchField(),
            const SizedBox(height: 12),
            _buildTabs(),
            if (isLoading) const LinearProgressIndicator()
            else if (loadError != null && activeClients.isEmpty) _buildErrorView()
            else if (_visibleClients.isEmpty)
              _EmptyClientsView(
                hasSearch: searchController.text.trim().isNotEmpty,
                isPending: selectedTab == 1, accent: _orange,
                onAddClient: _openClientRequests,
              )
            else _buildClientList(),
          ],
        ),
      ),
    );
  }

  Widget _metric(IconData icon, int count, String label) => Expanded(
    child: Column(children: [
      Row(mainAxisAlignment: MainAxisAlignment.center, children: [
        Icon(icon, size: 22), const SizedBox(width: 8),
        Text('$count', style: const TextStyle(fontSize: 23, fontWeight: FontWeight.w500)),
      ]),
      Text(label, textAlign: TextAlign.center, style: const TextStyle(color: _muted, fontSize: 13)),
    ]),
  );

  Future<void> _invite(BuildContext anchor) async {
    final user = ProfileController.to.userData;
    final coach = [user?.firstName, user?.lastName].whereType<String>().join(' ').trim();
    final brand = TenantBrandService.to.displayName;
    final box = anchor.findRenderObject() as RenderBox;
    try {
      await SharePlus.instance.share(ShareParams(
        sharePositionOrigin: box.localToGlobal(Offset.zero) & box.size,
        text: coach.isEmpty
            ? 'Join me on $brand for personal training. Reply here so we can connect.'
            : 'Train with me on $brand! Sign in as a member, search for $coach in Find a Trainer, and send me a training request.',
      ));
    } catch (_) {
      if (mounted) ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Couldn’t open sharing. Please try again.')));
    }
  }

  Widget _buildSearchField() {
    return Container(
      height: 48.h,
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(17.r),
        border: Border.all(color: _line),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withOpacity(0.025),
            blurRadius: 12,
            offset: const Offset(0, 4),
          ),
        ],
      ),
      child: TextField(
        controller: searchController,
        onChanged: (_) => setState(() {}),
        textInputAction: TextInputAction.search,
        style: TextStyle(
          color: _ink,
          fontSize: 13.sp,
          fontWeight: AppFontWeight.body,
        ),
        decoration: InputDecoration(
          hintText: 'Search by name or condition…',
          hintStyle: TextStyle(
            color: const Color(0xFFB0B3BA),
            fontSize: 13.sp,
            fontWeight: AppFontWeight.body,
          ),
          prefixIcon: Icon(
            Icons.search_rounded,
            color: const Color(0xFF747780),
            size: 21.r,
          ),
          suffixIcon: searchController.text.isEmpty
              ? null
              : IconButton(
                  tooltip: 'Clear search',
                  onPressed: () {
                    searchController.clear();
                    setState(() {});
                  },
                  icon: Icon(
                    Icons.close_rounded,
                    color: _muted,
                    size: 18.r,
                  ),
                ),
          border: InputBorder.none,
          contentPadding: EdgeInsets.symmetric(vertical: 15.h),
        ),
      ),
    );
  }

  Widget _buildTabs() {
    return Container(
      height: 46.h,
      padding: EdgeInsets.all(3.r),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16.r),
        border: Border.all(color: const Color(0xFFF0F0F2)),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withOpacity(0.035),
            blurRadius: 10,
            offset: const Offset(0, 5),
          ),
        ],
      ),
      child: Row(
        children: [
          _buildTabItem(
            label: 'All clients',
            index: 0,
            icon: Icons.group_rounded,
          ),
          _buildTabItem(
            label: 'Pending (${pendingClients.length})',
            index: 1,
            icon: Icons.schedule_rounded,
          ),
        ],
      ),
    );
  }

  Widget _buildClientList() {
    return ListView.builder(
        shrinkWrap: true, primary: false, physics: const NeverScrollableScrollPhysics(),
        padding: const EdgeInsets.only(top: 14),
        itemCount: _visibleClients.length,
        itemBuilder: (context, index) {
          final client = _visibleClients[index];
          return GestureDetector(
            onTap: () => Get.to(() => ClientDetailsScreen(client: client)),
            child: ClientCardWidget(
              client: client,
              isPending: selectedTab == 1,
              onAccept: () => _respondToRequest(client, accept: true),
              onReject: () => _respondToRequest(client, accept: false),
              onChat: () => Get.to(
                () => const ChatScreen(),
                arguments: ChatScreenArgs(
                  displayName: client['name'] ?? 'Client',
                  subtitle: 'client',
                  otherUserId: client['id'],
                  otherUserImage: client['profilePicture'],
                ),
              ),
            ),
          );
        },
    );
  }

  Future<void> _respondToRequest(
    Map<String, String> client, {
    required bool accept,
  }) async {
    final requestId = client['requestId'];
    if (requestId == null || requestId.isEmpty) return;

    final response = await ApiClient.patchData(
      '/trainer-request/$requestId/${accept ? 'accept' : 'reject'}',
      accept ? const {} : {'rejectionReason': 'Not a fit at this time.'},
    );
    if (!mounted) return;
    if (response.statusCode == 200) {
      Get.snackbar(
        accept ? 'Client accepted' : 'Request declined',
        accept
            ? '${client['name']} is now an active client.'
            : '${client['name']} was removed from pending requests.',
      );
      await _loadClients();
      return;
    }

    Get.snackbar(
      'Could not update request',
      response.statusText ?? 'Please try again.',
    );
  }

  void _openClientRequests() {
    final controller = BottomNavBarController.to;
    final requestIndex = controller.indexOfTab(NavItemId.request);
    if (requestIndex >= 0) {
      controller.onChange(requestIndex);
      return;
    }
    Get.snackbar(
      'Requests unavailable',
      'Client requests are not available for this account.',
    );
  }

  Widget _buildErrorView() {
    return Center(
      child: Container(
        width: double.infinity,
        padding: EdgeInsets.all(22.r),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(22.r),
          border: Border.all(color: _line),
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(Icons.cloud_off_outlined, size: 35.r, color: _muted),
            SizedBox(height: 12.h),
            Text(
              'Client data is unavailable',
              style: TextStyle(
                color: _ink,
                fontSize: 15.sp,
                fontWeight: AppFontWeight.section,
              ),
            ),
            SizedBox(height: 4.h),
            Text(
              loadError ?? 'Please try again.',
              textAlign: TextAlign.center,
              style: TextStyle(
                color: _muted,
                fontSize: 11.5.sp,
                fontWeight: AppFontWeight.body,
              ),
            ),
            SizedBox(height: 12.h),
            TextButton(
              onPressed: _loadClients,
              child: Text(
                'Retry',
                style: TextStyle(fontWeight: AppFontWeight.label),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildTabItem({
    required String label,
    required int index,
    required IconData icon,
  }) {
    final isSelected = selectedTab == index;

    return Expanded(
      child: Semantics(
        button: true,
        selected: isSelected,
        label: label,
        child: InkWell(
          onTap: () => setState(() => selectedTab = index),
          borderRadius: BorderRadius.circular(13.r),
          child: AnimatedContainer(
            duration: const Duration(milliseconds: 180),
            curve: Curves.easeOutCubic,
            alignment: Alignment.center,
            decoration: isSelected && P2PAccentPill.appliesToCurrentBrand
                ? P2PAccentPill.decoration(radius: 13.r)
                : BoxDecoration(
                    color: isSelected ? _orange : Colors.transparent,
                    borderRadius: BorderRadius.circular(13.r),
                    boxShadow: isSelected
                        ? [
                            BoxShadow(
                              color: _orange.withOpacity(0.18),
                              blurRadius: 7,
                              offset: const Offset(0, 3),
                            ),
                          ]
                        : null,
                  ),
            child: Row(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                Icon(
                  icon,
                  size: 16.r,
                  color: isSelected ? Colors.white : _muted,
                ),
                SizedBox(width: 7.w),
                Flexible(
                  child: Text(
                    label,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(
                      color: isSelected ? Colors.white : _muted,
                      fontSize: 11.5.sp,
                      height: 1,
                      fontWeight: AppFontWeight.label,
                    ),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

}

class _EmptyClientsView extends StatelessWidget {
  const _EmptyClientsView({
    required this.hasSearch,
    required this.isPending,
    required this.accent,
    required this.onAddClient,
  });

  final bool hasSearch;
  final bool isPending;
  final Color accent;
  final VoidCallback onAddClient;

  @override
  Widget build(BuildContext context) {
    final title = hasSearch
        ? 'No matching clients'
        : isPending
            ? 'No pending requests'
            : 'No clients found';
    final description = hasSearch
        ? 'Try another name, goal, or condition.'
        : isPending
            ? 'New client requests will appear here.'
            : 'Start building your client list and help them reach their goals.';

    return LayoutBuilder(
      builder: (context, constraints) {
        return SingleChildScrollView(
          physics: const AlwaysScrollableScrollPhysics(),
          padding: EdgeInsets.fromLTRB(18.w, 42.h, 18.w, 90.h),
          child: ConstrainedBox(
            constraints: BoxConstraints(
              minHeight: ((constraints.hasBoundedHeight ? constraints.maxHeight : 132.h) - 132.h)
                  .clamp(0.0, double.infinity)
                  .toDouble(),
            ),
            child: Center(
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Container(
                    width: 74.r,
                    height: 74.r,
                    decoration: BoxDecoration(
                      color: accent.withOpacity(0.075),
                      shape: BoxShape.circle,
                      border: Border.all(color: accent.withOpacity(0.10)),
                    ),
                    child: Icon(
                      hasSearch
                          ? Icons.manage_search_rounded
                          : isPending
                              ? Icons.schedule_rounded
                              : Icons.person_add_alt_1_rounded,
                      size: 32.r,
                      color: accent,
                    ),
                  ),
                  SizedBox(height: 16.h),
                  Text(
                    title,
                    textAlign: TextAlign.center,
                    style: TextStyle(
                      color: const Color(0xFF17181B),
                      fontSize: 17.sp,
                      height: 1.1,
                      fontWeight: FontWeight.w600,
                      letterSpacing: -0.25,
                    ),
                  ),
                  SizedBox(height: 8.h),
                  ConstrainedBox(
                    constraints: BoxConstraints(maxWidth: 265.w),
                    child: Text(
                      description,
                      textAlign: TextAlign.center,
                      style: TextStyle(
                        color: const Color(0xFF737780),
                        fontSize: 11.5.sp,
                        height: 1.35,
                        fontWeight: AppFontWeight.body,
                      ),
                    ),
                  ),
                  if (!hasSearch) ...[
                    SizedBox(height: 18.h),
                    SizedBox(
                      width: 220.w,
                      height: 44.h,
                      child: ElevatedButton.icon(
                        onPressed: onAddClient,
                        style: ElevatedButton.styleFrom(
                          backgroundColor: accent,
                          foregroundColor: Colors.white,
                          elevation: 0,
                          shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(22.r),
                          ),
                        ),
                        icon: Icon(Icons.add_rounded, size: 18.r),
                        label: Text(
                          'Open requests',
                          style: TextStyle(
                            fontSize: 12.sp,
                            fontWeight: AppFontWeight.label,
                          ),
                        ),
                      ),
                    ),
                  ],
                ],
              ),
            ),
          ),
        );
      },
    );
  }
}

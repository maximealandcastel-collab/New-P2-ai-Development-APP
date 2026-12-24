import 'dart:async';
import 'post_composer_style.dart';
import 'package:pler_to_pler_app/features/community/data/models/user_post_model.dart';
import 'package:pler_to_pler_app/widgets/pearl_scaffold.dart';
import 'package:flutter/material.dart';
import 'package:pler_to_pler_app/core/services/tenant_brand_service.dart';
import 'package:pler_to_pler_app/core/themes/enterprise_gym_theme.dart';
import 'package:pler_to_pler_app/features/gyms/data/services/enterprise_service.dart';
import 'package:pler_to_pler_app/services/network/api_client.dart';

class CommunityForum extends StatelessWidget {
  const CommunityForum({super.key, this.publicPosts = const [], this.onOpen,
      this.onRefreshPosts, this.active = false});
  final List<UserPostModel> publicPosts;
  final ValueChanged<UserPostModel>? onOpen;
  final Future<void> Function()? onRefreshPosts;
  final bool active;
  @override
  Widget build(BuildContext context) => ValueListenableBuilder(
    valueListenable: EnterpriseService.instance.active,
    builder: (context, _, __) {
      final brand = TenantBrandService.to.activeBrand;
      final gym = brand?.tenantId ?? '';
      return _Board(
        key: ValueKey(gym),
        gym: gym,
        forum: this,
        name: brand?.displayName ?? 'P2P',
      );
    },
  );
}

class _Board extends StatefulWidget {
  final String gym, name;
  final CommunityForum forum;
  const _Board({super.key, required this.forum, required this.gym, required this.name});
  @override
  State<_Board> createState() => _BoardState();
}

typedef _Post = Map<String, dynamic>;
const _categories = [
  'All Posts',
  'Progress',
  'Nutrition',
  'Workouts',
  'Mindset',
];
const _icons = [
  Icons.grid_view_rounded,
  Icons.signal_cellular_alt,
  Icons.apple_outlined,
  Icons.fitness_center,
  Icons.spa_outlined,
];
const _photos = [
  'workout_split_banner.png',
  'training_styles/hiit.png',
  'meal_plan_banner.jpg',
  'training_styles/weight_lifting.png',
  'training_styles/mobility.png',
];
String _age(String date) {
  final d = DateTime.now().difference(DateTime.parse(date));
  return d.inDays > 0
      ? '${d.inDays}d ago'
      : d.inHours > 0
      ? '${d.inHours}h ago'
      : d.inMinutes > 0
      ? '${d.inMinutes}m ago'
      : 'Just now';
}

class _BoardState extends State<_Board> {
  List<_Post> posts = [];
  String category = _categories.first, order = 'Latest';
  bool busy = true, failed = false;
  int page = 0, revision = 0;
  Timer? _refreshTimer;
  bool _pollingDiscussions = false;
  EnterpriseGymTheme get brand =>
      Theme.of(context).extension<EnterpriseGymTheme>() ??
      TenantBrandService.to.theme;
  Color get accent => brand.iconAccent;
  @override
  void initState() {
    super.initState();
    load();
    _refreshTimer = Timer.periodic(const Duration(seconds: 20), (_) {
      if (widget.forum.active && ModalRoute.of(context)?.isCurrent == true &&
          WidgetsBinding.instance.lifecycleState == AppLifecycleState.resumed) {
        widget.forum.onRefreshPosts?.call();
        if (!busy && !_pollingDiscussions) {
          _pollingDiscussions = true;
          unawaited(load(resetPage: false).whenComplete(() {
            _pollingDiscussions = false;
          }));
        }
      }
    });
  }

  @override
  void dispose() {
    _refreshTimer?.cancel();
    super.dispose();
  }

  Future<dynamic> request(String path, [_Post? input]) async {
    final url = '/community$path?gym=${Uri.encodeQueryComponent(widget.gym)}';
    final result = input == null
        ? await ApiClient.getData(url)
        : await ApiClient.postData(url, input);
    if (result.statusCode != 200 && result.statusCode != 201) throw Exception();
    return result.body['data'];
  }

  Future<void> load({bool resetPage = true}) async {
    final id = ++revision;
    try {
      final rows = await request('') as List;
      final data = rows.whereType<Map>().map((row) => Map<String, dynamic>.from(row)).toList();
      if (mounted && id == revision)
        setState(() {
          posts = data;
          busy = failed = false;
          if (resetPage) page = 0;
        });
    } catch (_) {
      if (mounted && id == revision)
        setState(() {
          busy = false;
          failed = true;
        });
    }
  }

  void update(_Post p) {
    if (!mounted) return;
    ++revision;
    setState(() {
      page = 0;
      posts = [p, ...posts.where((e) => e['id'] != p['id'])];
      failed = busy = false;
    });
  }

  Future<void> edit([_Post? initial, String? promptTopic, String? promptTitle]) async {
    final creating = initial == null;
    var item = initial;
    String title = promptTitle ?? '',
        body = '',
        topic = promptTopic ?? (category == _categories.first ? 'Progress' : category);
    bool sending = false, loading = !creating, started = false;
    String error = '';
    int serial = 0;
    final theme = brand;
    await showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      useSafeArea: true,
      backgroundColor: creating ? const Color(0xFFFCFAF9) : Colors.white,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, refresh) {
          Future<void> submit(String action, [_Post? payload]) async {
            if (sending) return;
            refresh(() {
              sending = true;
              error = '';
            });
            try {
              final data =
                  await request(
                        creating ? '' : '/${initial!['id']}$action',
                        payload,
                      )
                      as _Post;
              if (!mounted || !ctx.mounted) return;
              update(data);
              if (creating) {
                setState(() {
                  category = topic;
                  order = "Latest";
                });
                Navigator.pop(ctx);
                return;
              }
              refresh(() {
                item = data;
                loading = false;
                sending = false;
                if (action == '/reply') {
                  body = '';
                  serial++;
                }
              });
            } catch (_) {
              if (ctx.mounted)
                refresh(() {
                  sending = false;
                  error = 'Could not complete this request. Try again.';
                });
            }
          }

          if (!started && !creating) {
            started = true;
            WidgetsBinding.instance.addPostFrameCallback((_) {
              if (ctx.mounted) submit('');
            });
          }
          final p = item;
          return SafeArea(
            child: Padding(
              padding: EdgeInsets.only(
                bottom: MediaQuery.viewInsetsOf(ctx).bottom,
              ),
              child: SingleChildScrollView(
                padding: const EdgeInsets.all(20),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Row(
                      children: [
                        Expanded(
                          child: Text(
                            creating ? 'Start a discussion' : p!['title'],
                            style: creating ? heading.copyWith(fontSize: 22) : heading,
                          ),
                        ),
                        CloseButton(onPressed: () => Navigator.pop(ctx)),
                      ],
                    ),
                    if (creating) ...[
                      const Text('Choose a topic for your question or update.', style: small),
                      const SizedBox(height: 14),
                      PostCategoryChoices(
                        labels: _categories.skip(1).toList(),
                        icons: _icons.skip(1).toList(),
                        selected: _categories.indexOf(topic) - 1,
                        onSelected: sending ? null : (index) => refresh(() => topic = _categories[index + 1]),
                      ),
                      const SizedBox(height: 16),
                      TextFormField(
                        initialValue: title,
                        enabled: !sending,
                        style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w400),
                        maxLength: 100,
                        onChanged: (s) => title = s.trim(),
                        decoration: const InputDecoration(
                          labelText: 'Title',
                          hintText: 'Give your discussion a title',
                          counterStyle: small,
                          hintStyle: small,
                          filled: true,
                          fillColor: Colors.white,
                        ),
                      ),
                    ] else if (p != null) ...[
                      Text(
                        "${p['author']} · ${p['category']} · ${_age(p['date'])}",
                        style: small,
                      ),
                      const SizedBox(height: 12),
                      Text(p['body']),
                      Row(
                        children: [
                          IconButton(
                            tooltip: 'Like',
                            icon: Icon(
                              p['liked']
                                  ? Icons.favorite
                                  : Icons.favorite_border,
                              color: theme.iconAccent,
                            ),
                            onPressed: loading
                                ? null
                                : () =>
                                      submit('/like', {'enabled': !p['liked']}),
                          ),
                          Text("${p['hearts']}"),
                          const Spacer(),
                          IconButton(
                            tooltip: 'Bookmark',
                            icon: Icon(
                              p['saved']
                                  ? Icons.bookmark
                                  : Icons.bookmark_border,
                            ),
                            onPressed: loading
                                ? null
                                : () =>
                                      submit('/save', {'enabled': !p['saved']}),
                          ),
                        ],
                      ),
                      if (loading && error.isEmpty)
                        const LinearProgressIndicator(),
                      if (loading && error.isNotEmpty)
                        TextButton(
                          onPressed: () => submit(''),
                          child: const Text('Retry'),
                        ),
                      for (final r in p['replies'] ?? []) ...[
                        const Divider(),
                        Text(
                          "${r['author']} · ${_age(r['date'])}",
                          style: small,
                        ),
                        Text(r['body']),
                      ],
                    ],
                    if (error.isNotEmpty)
                      Text(error, style: const TextStyle(color: Colors.red)),
                    if (!loading) ...[
                      TextField(
                        key: ValueKey(serial),
                        enabled: !sending,
                        style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w400),
                        maxLength: 1600,
                        minLines: 2,
                        maxLines: 6,
                        onChanged: (s) => body = s.trim(),
                        decoration: InputDecoration(
                          counterStyle: small,
                          hintStyle: small,
                          filled: creating,
                          fillColor: Colors.white,
                          hintText: creating
                              ? 'Share a question or update'
                              : 'Write a reply',
                        ),
                      ),
                      const SizedBox(height: 10),
                      DecoratedBox(
                        decoration: BoxDecoration(
                          gradient: theme.ctaGradient,
                          borderRadius: BorderRadius.circular(28),
                        ),
                        child: TextButton(
                          onPressed: sending
                              ? null
                              : () {
                                  if (body.isEmpty ||
                                      (creating && title.isEmpty)) {
                                    refresh(
                                      () =>
                                          error = 'Complete the fields first.',
                                    );
                                    return;
                                  }
                                  if (creating) {
                                    submit('', {
                                      'category': topic,
                                      'title': title,
                                      'body': body,
                                    });
                                  } else {
                                    submit('/reply', {'body': body});
                                  }
                                },
                          child: Text(
                            sending
                                ? 'Sending…'
                                : creating
                                ? 'Publish discussion'
                                : 'Reply',
                            style: TextStyle(color: theme.textOnGradient, fontSize: 14, fontWeight: FontWeight.w500),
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
      ),
    );
  }

  static const heading = TextStyle(
    fontSize: 16,
    fontWeight: FontWeight.w500,
    color: Color(0xff171820),
    letterSpacing: -.45,
  );
  static const small = TextStyle(fontSize: 12, color: Color(0xff636671));
  int score(_Post p) => (p['count'] + p['hearts']) as int;
  Widget photo(String path) => Image.asset(
    'assets/images/$path',
    fit: BoxFit.cover,
    errorBuilder: (_, __, ___) => const ColoredBox(color: Color(0xff252728)),
  );
  Widget banner(String image, Widget content, {bool blendEdges = false}) {
    Widget backdrop = Stack(
      fit: StackFit.expand,
      children: [
        photo(image),
        DecoratedBox(
          decoration: BoxDecoration(
            gradient: LinearGradient(
              colors: [Colors.black87, Colors.black54, accent.withOpacity(.12)],
            ),
          ),
        ),
      ],
    );
    if (blendEdges) {
      backdrop = ShaderMask(
        blendMode: BlendMode.dstIn,
        shaderCallback: (bounds) {
          final fade = (36 / bounds.height).clamp(0.0, .25).toDouble();
          return LinearGradient(
            begin: Alignment.topCenter,
            end: Alignment.bottomCenter,
            colors: const [
              Colors.transparent,
              Colors.white,
              Colors.white,
              Colors.transparent,
            ],
            stops: [0, fade, 1 - fade, 1],
          ).createShader(bounds);
        },
        child: backdrop,
      );
    }
    return Stack(
      fit: blendEdges ? StackFit.loose : StackFit.expand,
      alignment: Alignment.centerLeft,
      children: [
        Positioned.fill(child: backdrop),
        DefaultTextStyle(
          style: const TextStyle(color: Colors.white, fontSize: 13),
          child: content,
        ),
      ],
    );
  }

  Widget section(IconData icon, String title, Widget action) => Row(
    children: [
      Icon(icon, color: accent, size: 21),
      const SizedBox(width: 7),
      Expanded(child: Text(title, style: heading)),
      action,
    ],
  );
  Widget card(_Post p) => GestureDetector(
    onTap: () => edit(p),
    child: ClipRRect(
      borderRadius: BorderRadius.circular(18),
      child: banner(
        _photos[_categories.indexOf(p['category'])],
        Padding(
          padding: const EdgeInsets.fromLTRB(14, 2, 6, 12),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Expanded(
                    child: Text(
                      p['category'],
                      style: const TextStyle(fontWeight: FontWeight.bold),
                    ),
                  ),
                  IconButton(
                    tooltip: 'Bookmark',
                    icon: Icon(
                      p['saved'] ? Icons.bookmark : Icons.bookmark_border,
                      color: Colors.white,
                    ),
                    onPressed: () async {
                      try {
                        update(
                          await request("/${p['id']}/save", {
                            'enabled': !p['saved'],
                          }),
                        );
                      } catch (_) {
                        if (mounted)
                          ScaffoldMessenger.of(context).showSnackBar(
                            const SnackBar(
                              content: Text('Unable to save post'),
                            ),
                          );
                      }
                    },
                  ),
                ],
              ),
              Text(
                p['title'],
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: const TextStyle(
                  fontSize: 17,
                  fontWeight: FontWeight.bold,
                ),
              ),
              Text(p['body'], maxLines: 1, overflow: TextOverflow.ellipsis),
              const Spacer(),
              Row(
                children: [
                  Expanded(
                    child: Text(
                      "${p['author']} · ${_age(p['date'])}",
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                    ),
                  ),
                  Icon(
                    p['liked'] ? Icons.favorite : Icons.favorite_border,
                    color: Colors.white,
                    size: 17,
                  ),
                  Text(" ${p['hearts']}   "),
                  const Icon(
                    Icons.chat_bubble_outline,
                    color: Colors.white,
                    size: 16,
                  ),
                  Text(" ${p['count']}  "),
                ],
              ),
            ],
          ),
        ),
      ),
    ),
  );
  @override
  Widget build(BuildContext context) {
    final list =
        posts
            .where(
              (p) =>
                  (category == _categories.first ||
                      p['category'] == category) &&
                  (order != 'Saved' || p['saved'] == true),
            )
            .toList()
          ..sort((a, b) => b['date'].compareTo(a['date']));
    final ranked = [...list]..sort((a, b) => score(b).compareTo(score(a)));
    final top = ranked.take(3).toList();
    final navInset = MediaQuery.paddingOf(context).bottom;
    final scale = MediaQuery.textScalerOf(context).scale(14) / 14;
    return Material(
      color: Colors.transparent,
      child: PearlBody(
        arc: PearlArc.lowerRight,
        child: SafeArea(
        bottom: false,
        child: Column(
          children: [
            SizedBox(height: 52 * scale.clamp(1, 3) + 12),
            Expanded(
              child: Stack(
                children: [
                  RefreshIndicator(
                    onRefresh: () async {
                      await Future.wait([load(), if (widget.forum.onRefreshPosts != null)
                        widget.forum.onRefreshPosts!()]);
                    },
                    child: ListView(
                      physics: const AlwaysScrollableScrollPhysics(),
                      padding: EdgeInsets.only(bottom: navInset + 96),
                      children: [
                        ConstrainedBox(
                          constraints: const BoxConstraints(minHeight: 190),
                          child: banner(
                            _photos.first,
                            Padding(
                              padding: const EdgeInsets.symmetric(
                                horizontal: 18,
                                vertical: 42,
                              ),
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                mainAxisAlignment: MainAxisAlignment.center,
                                children: [
                                  Text(
                                    '${widget.name.toUpperCase()} COMMUNITY',
                                    maxLines: 1,
                                    overflow: TextOverflow.ellipsis,
                                    style: TextStyle(
                                      color: brand.primaryBrandColor,
                                      letterSpacing: 2,
                                      fontWeight: FontWeight.w500,
                                      fontSize: 12,
                                    ),
                                  ),
                                  const SizedBox(height: 6),
                                  const FittedBox(
                                    fit: BoxFit.scaleDown,
                                    child: Text(
                                      'Connect. Learn. Grow.',
                                      style: TextStyle(
                                        fontSize: 21,
                                        fontWeight: FontWeight.w500,
                                        letterSpacing: -.7,
                                      ),
                                    ),
                                  ),
                                  const SizedBox(height: 6),
                                  const Text(
                                    'A community of real people, real progress,\nand shared goals.',
                                  ),
                                  if (posts.isNotEmpty)
                                    Padding(
                                      padding: const EdgeInsets.only(top: 14),
                                      child: Text(
                                        '${posts.length} recent discussions',
                                      ),
                                    ),
                                ],
                              ),
                            ),
                            blendEdges: true,
                          ),
                        ),
                        Padding(
                          padding: const EdgeInsets.all(12),
                          child: Row(
                            children: [
                              for (int i = 0; i < 5; i++)
                                Expanded(
                                  child: GestureDetector(
                                    onTap: () => setState(() {
                                      category = _categories[i];
                                      page = 0;
                                    }),
                                    child: Container(
                                      margin: const EdgeInsets.symmetric(
                                        horizontal: 2,
                                      ),
                                      padding: const EdgeInsets.symmetric(
                                        vertical: 11,
                                        horizontal: 2,
                                      ),
                                      decoration: BoxDecoration(
                                        color: brand.surfaceTint.withValues(alpha: .65),
                                        borderRadius: BorderRadius.circular(15),
                                        border: Border.all(
                                          color: category == _categories[i]
                                              ? accent
                                              : Colors.transparent,
                                        ),
                                      ),
                                      child: Column(
                                        children: [
                                          Icon(
                                            _icons[i],
                                            size: 21,
                                            color: category == _categories[i]
                                                ? accent
                                                : Colors.black87,
                                          ),
                                          const SizedBox(height: 5),
                                          FittedBox(
                                            fit: BoxFit.scaleDown,
                                            child: Text(
                                              _categories[i],
                                              style: const TextStyle(
                                                fontSize: 11,
                                                fontWeight: FontWeight.w600,
                                              ),
                                            ),
                                          ),
                                        ],
                                      ),
                                    ),
                                  ),
                                ),
                            ],
                          ),
                        ),
                        if (category == _categories.first && order != 'Saved' &&
                            widget.forum.publicPosts.isNotEmpty) ...[
                          const Padding(
                            padding: EdgeInsets.fromLTRB(16, 4, 16, 8),
                            child: Text('Public community posts', style: heading),
                          ),
                          for (final post in widget.forum.publicPosts.take(3))
                            Card(
                              color: Colors.white70,
                              margin: const EdgeInsets.fromLTRB(16, 0, 16, 12),
                              child: ListTile(
                                contentPadding: const EdgeInsets.all(12),
                                onTap: () => widget.forum.onOpen?.call(post),
                                leading: post.videoUrl.isNotEmpty
                                    ? Icon(Icons.play_circle_outline, color: accent)
                                    : post.afterImageUrl.isNotEmpty || post.beforeImageUrl.isNotEmpty
                                        ? Image.network(
                                            post.afterImageUrl.isNotEmpty ? post.afterImageUrl : post.beforeImageUrl,
                                            width: 56, height: 56, fit: BoxFit.contain,
                                            errorBuilder: (_, __, ___) => const Icon(Icons.photo_outlined),
                                          )
                                        : Icon(Icons.notes_rounded, color: accent),
                                title: Text(post.author, style: heading),
                                subtitle: Text((post.caption ?? '').trim().isEmpty
                                    ? (post.videoUrl.isEmpty ? 'Photo' : 'Video')
                                    : post.caption!, maxLines: 3, overflow: TextOverflow.ellipsis),
                                trailing: const Icon(Icons.chevron_right),
                              ),
                            ),
                        ],
                        if (busy)
                          const Center(child: CircularProgressIndicator()),
                        if (failed)
                          Center(
                            child: TextButton(
                              onPressed: load,
                              child: const Text(
                                'Community unavailable · Retry',
                              ),
                            ),
                          ),
                        if (top.isNotEmpty) ...[
                          Padding(
                            padding: const EdgeInsets.symmetric(horizontal: 16),
                            child: section(
                              Icons.local_fire_department_outlined,
                              'Trending in the Community',
                              TextButton(
                                onPressed: () => showModalBottomSheet<void>(
                                  context: context,
                                  builder: (ctx) => SafeArea(
                                    child: ListView(
                                      children: [
                                        for (final p in ranked)
                                          ListTile(
                                            title: Text(p['title']),
                                            subtitle: Text(
                                              "${p['hearts']} likes · ${p['count']} replies",
                                            ),
                                            onTap: () {
                                              Navigator.pop(ctx);
                                              edit(p);
                                            },
                                          ),
                                      ],
                                    ),
                                  ),
                                ),
                                child: Text(
                                  'See All →',
                                  style: TextStyle(color: accent),
                                ),
                              ),
                            ),
                          ),
                          SizedBox(
                            height: 145 * scale.clamp(1, 4),
                            child: PageView(
                              key: ValueKey('$category$order$revision'),
                              onPageChanged: (i) => setState(() => page = i),
                              children: [
                                for (final p in top)
                                  Padding(
                                    padding: const EdgeInsets.symmetric(
                                      horizontal: 16,
                                    ),
                                    child: card(p),
                                  ),
                              ],
                            ),
                          ),
                          Row(
                            mainAxisAlignment: MainAxisAlignment.center,
                            children: [
                              for (int i = 0; i < top.length; i++)
                                Container(
                                  width: 6,
                                  height: 6,
                                  margin: const EdgeInsets.symmetric(
                                    horizontal: 3,
                                    vertical: 10,
                                  ),
                                  decoration: BoxDecoration(
                                    shape: BoxShape.circle,
                                    color: i == page ? accent : Colors.black12,
                                  ),
                                ),
                            ],
                          ),
                        ],
                        Padding(
                          padding: const EdgeInsets.symmetric(horizontal: 16),
                          child: section(
                            Icons.forum_outlined,
                            'Recent Discussions',
                            DropdownButton<String>(
                              value: order,
                              underline: const SizedBox(),
                              style: TextStyle(
                                color: accent,
                                fontWeight: FontWeight.w600,
                              ),
                              items: [
                                for (final s in ['Latest', 'Popular', 'Saved'])
                                  DropdownMenuItem(value: s, child: Text(s)),
                              ],
                              onChanged: (v) => setState(() {
                                order = v!;
                                page = 0;
                              }),
                            ),
                          ),
                        ),
                        if (list.isEmpty && !busy && !failed && order != 'Saved')
                          for (final prompt in const {
                            'Workouts': 'Which exercise would you like a coach to break down next?',
                            'Progress': 'What feels easier this week than it did last month?',
                            'Mindset': 'What helps you get moving on a busy day?',
                            'Nutrition': 'What is your go-to meal after a workout?',
                          }.entries)
                            if (category == _categories.first || category == prompt.key)
                              ListTile(
                                leading: Icon(Icons.forum_outlined, color: accent),
                                title: Text('P2P coaching prompt · ${prompt.key}', style: small),
                                subtitle: Text(prompt.value),
                                onTap: () => edit(null, prompt.key, prompt.value),
                              ),
                        if (list.isEmpty && !busy && !failed && order == 'Saved')
                          Padding(
                            padding: const EdgeInsets.all(24),
                            child: Text(
                              'No saved discussions here.',
                              textAlign: TextAlign.center,
                            ),
                          ),
                        for (final p in order == 'Popular' ? ranked : list)
                          ListTile(
                            onTap: () => edit(p),
                            leading: ClipRRect(
                              borderRadius: BorderRadius.circular(10),
                              child: SizedBox(
                                width: 56,
                                height: 44,
                                child: photo(
                                  _photos[_categories.indexOf(p['category'])],
                                ),
                              ),
                            ),
                            title: Text(
                              p['title'],
                              style: heading.copyWith(fontSize: 14),
                            ),
                            subtitle: Text(
                              "${p['category']} · ${p['count']} replies · ${_age(p['date'])}",
                              style: small,
                            ),
                            trailing: const Icon(Icons.chevron_right, size: 18),
                          ),
                      ],
                    ),
                  ),
                  Positioned(
                    right: 16,
                    bottom: navInset + 16,
                    child: DecoratedBox(
                      decoration: BoxDecoration(
                        shape: BoxShape.circle,
                        gradient: brand.ctaGradient,
                      ),
                      child: IconButton(
                        tooltip: 'New discussion',
                        onPressed: () => edit(),
                        icon: Icon(
                          Icons.edit_outlined,
                          color: brand.textOnGradient,
                        ),
                        padding: const EdgeInsets.all(15),
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
      ),
    );
  }
}

import 'shared_workout_player.dart';
import 'package:pler_to_pler_app/widgets/coach_portrait.dart';
import 'package:flutter/material.dart';
import 'package:pler_to_pler_app/core/services/tenant_brand_service.dart';
import 'package:pler_to_pler_app/features/contents/presentation/arguments/video_player_args.dart';
import 'package:pler_to_pler_app/features/marketplace/data/marketplace_models.dart';
import 'package:pler_to_pler_app/features/marketplace/data/marketplace_service.dart';
import 'package:pler_to_pler_app/features/user/workout_find/presentation/workout_find_screen.dart';
import 'package:pler_to_pler_app/widgets/pearl_scaffold.dart';

class TrainerLibraryActions extends StatelessWidget {
  const TrainerLibraryActions({
    super.key,
    required this.trainerId,
    required this.trainerName,
    this.service,
    this.showGenerate = true,
    this.onGenerate,
  });

  final String trainerId;
  final String trainerName;
  final MarketplaceService? service;
  final bool showGenerate;
  final VoidCallback? onGenerate;

  @override
  Widget build(BuildContext context) {
    final accent = TenantBrandService.to.primaryColor;
    return Material(
      color: Colors.white,
      borderRadius: BorderRadius.circular(18),
      clipBehavior: Clip.antiAlias,
      child: Column(children: [
        ListTile(
          leading: Icon(Icons.play_circle_outline, color: accent),
          title: const Text('Video library'),
          trailing: const Icon(Icons.chevron_right),
          onTap: () => Navigator.of(context).push(MaterialPageRoute<void>(
            builder: (_) => DefaultTabController(
              length: 2,
              child: Scaffold(
                appBar: AppBar(title: const Text('Video library'), bottom: TabBar(
                  indicatorColor: accent,
                  tabs: const [Tab(text: 'Full workouts'), Tab(text: 'Exercise demos')],
                )),
                body: TabBarView(children: [
                  for (final full in [true, false])
                    _TrainerLibrary(
                      key: ValueKey(full), full: full,
                      trainerId: trainerId, trainerName: trainerName,
                      service: service ?? MarketplaceService.instance,
                    ),
                ]),
              ),
            ),
          )),
        ),
        if (showGenerate) ListTile(
          leading: Icon(Icons.fitness_center, color: accent),
          title: const Text('Generate workout'),
          trailing: const Icon(Icons.chevron_right),
          onTap: onGenerate ?? () => Navigator.of(context).push(MaterialPageRoute<void>(
            builder: (_) => WorkoutFinderFlow(trainerId: trainerId),
          )),
        ),
      ]),
    );
  }
}

class _TrainerLibrary extends StatefulWidget {
  final bool full;
  const _TrainerLibrary({super.key, required this.full,
    required this.trainerId,
    required this.trainerName,
    required this.service,
  });

  final String trainerId;
  final String trainerName;
  final MarketplaceService service;

  @override
  State<_TrainerLibrary> createState() => _TrainerLibraryState();
}

class _TrainerLibraryState extends State<_TrainerLibrary> {
  late final _portraits = loadCoachPhotos(widget.trainerId);
  final _videos = <TrainerVideo>[];
  int? _offset = 0;
  bool _loading = false;
  String? _error;
  String? _opening;

  @override
  void initState() {
    super.initState();
    _load();
  }

  void _handleError(Object error) {
    if (!mounted) return;
    final status = error is MarketplaceException ? error.statusCode : null;
    setState(() {
      if (status == 401 || status == 403) {
        _videos.clear();
        _offset = 0;
        _error = 'Check your booking or subscription to access these videos.';
      } else if (status == 503) {
        _error = 'The exercise library is temporarily unavailable.';
      } else {
        _error = 'Couldn’t load exercise videos. Please try again.';
      }
    });
  }

  Future<void> _load({bool refresh = false}) async {
    if (_loading || _opening != null) return;
    final offset = refresh ? 0 : _offset;
    if (offset == null) return;
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final page = widget.full
          ? await widget.service.sharedWorkouts(widget.trainerId, offset: offset)
          : await widget.service.trainerVideos(widget.trainerId, offset: offset);
      if (!mounted) return;
      setState(() {
        if (offset == 0) _videos.clear();
        final seen = _videos.map((video) => video.id).toSet();
        _videos.addAll(page.items.where((item) => seen.add(item.id)));
        _offset = page.nextOffset;
      });
    } catch (error) {
      if (refresh && mounted) _offset = 0;
      _handleError(error);
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _play(TrainerVideo video) async {
    if (_opening != null || _loading) return;
    setState(() => _opening = video.id);
    try {
      if (widget.full) {
        final segments = await widget.service.sharedPlayback(widget.trainerId, video.id);
        if (!mounted || ModalRoute.of(context)?.isCurrent != true) return;
        await Navigator.of(context).push(MaterialPageRoute<void>(
          builder: (_) => SharedWorkoutPlayer(
            title: video.title, segments: segments,
            reload: () => widget.service.sharedPlayback(widget.trainerId, video.id),
          )));
        return;
      }
      final url = await widget.service.trainerPlayback(widget.trainerId, video.id);
      if (!mounted || ModalRoute.of(context)?.isCurrent != true) return;
      await VideoPlayerArgs.open<void>(videoUrl: url, title: video.title);
    } catch (error) {
      if (!mounted) return;
      if (error is MarketplaceException && [401, 403].contains(error.statusCode)) {
        _handleError(error);
      } else {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Couldn’t open this video. Try again.')),
        );
      }
    } finally {
      if (mounted) setState(() => _opening = null);
    }
  }

  @override
  Widget build(BuildContext context) {
    final accent = TenantBrandService.to.primaryColor;
    return PearlBody(
      child: SafeArea(
        child: RefreshIndicator(
          onRefresh: () => _load(refresh: true),
          child: ListView.builder(
            physics: const AlwaysScrollableScrollPhysics(),
            padding: const EdgeInsets.all(16),
            itemCount: _videos.length + 2,
            itemBuilder: (context, index) {
              if (index == 0) {
                return Padding(
                  padding: const EdgeInsets.only(bottom: 16),
                  child: Row(children: [
                    FutureBuilder<List<String>>(
                      future: _portraits,
                      builder: (_, snapshot) => ClipOval(child: SizedBox.square(
                        dimension: 44,
                        child: CoachPortrait(urls: snapshot.data ?? const [],
                          fallback: const Icon(Icons.person_outline)),
                      )),
                    ),
                    const SizedBox(width: 12),
                    Expanded(child: Text(widget.trainerName, style: Theme.of(context).textTheme.titleLarge)),
                  ]),
                );
              }
              if (index > _videos.length) {
                if (_loading) return LinearProgressIndicator(color: accent);
                if (_error != null) {
                  return Column(children: [
                    Text(_error!),
                    TextButton(onPressed: () => _load(), child: const Text('Retry')),
                  ]);
                }
                if (_offset != null) {
                  return TextButton(onPressed: () => _load(), child: const Text('Load more'));
                }
                return _videos.isEmpty
                    ? Text(widget.full ? 'No full workouts are available yet.' : 'No standalone demos yet. See Full workouts.')
                    : const SizedBox.shrink();
              }
              final video = _videos[index - 1];
              return Card(
                color: Colors.white,
                elevation: 0,
                child: ListTile(
                  leading: Icon(Icons.play_circle_outline, color: accent),
                  title: Text(video.title),
                  trailing: _opening == video.id
                      ? const SizedBox.square(dimension: 20, child: CircularProgressIndicator(strokeWidth: 2))
                      : const Icon(Icons.chevron_right),
                  onTap: () => _play(video),
                ),
              );
            },
          ),
        ),
      ),
    );
  }
}

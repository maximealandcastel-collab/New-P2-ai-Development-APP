import 'package:pler_to_pler_app/services/network/api_client.dart';
import 'package:flutter/material.dart';
import 'package:pler_to_pler_app/services/api_urls.dart';
import 'package:pler_to_pler_app/features/contents/presentation/arguments/video_player_args.dart';

List<String> trainerPortraits(String id, dynamic data) {
  if (id.isEmpty || data is! Map || (data['_id'] ?? data['id']) != id) return const [];
  final user = data['userId'];
  return coachPhotos(data['profileImage'], user is Map ? user['profilePicture'] : null);
}

List<String> coachPhotos(dynamic primary, dynamic secondary) {
  final photos = <String>{};
  for (final value in [primary, secondary]) {
    if (value is! String || value.trim().isEmpty) continue;
    final raw = value.trim();
    final url = VideoPlayerArgs.httpsUrl(raw.startsWith('/') && !raw.startsWith('//')
        ? Uri.parse(ApiUrls.baseUrl).resolve(raw).toString() : raw);
    if (url != null) photos.add(url);
  }
  return photos.toList();
}

class CoachPortrait extends StatelessWidget {
  const CoachPortrait({super.key, required this.urls, required this.fallback,
    this.alignment = const Alignment(0, -.55)});
  final List<String> urls;
  final Widget fallback;
  final Alignment alignment;

  @override
  Widget build(BuildContext context) {
    Widget photo(int index) {
      if (index >= urls.length) return fallback;
      return Image.network(urls[index], fit: BoxFit.cover, alignment: alignment,
        errorBuilder: (_, __, ___) => photo(index + 1));
    }
    return photo(0);
  }
}

Future<List<String>> loadCoachPhotos(String id) async {
  try {
    final response = await ApiClient.getData('/trainer/${Uri.encodeComponent(id)}');
    if (response.statusCode == 200 && response.body is Map) {
      return trainerPortraits(id, response.body['data']);
    }
  } catch (_) {
    // Losing the portrait must never block a member's training plan.
  }
  return const [];
}

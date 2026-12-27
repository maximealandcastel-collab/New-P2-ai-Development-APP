import 'package:get/get.dart';
import 'package:pler_to_pler_app/core/routes/app_routes.dart';

class VideoPlayerArgs {
  const VideoPlayerArgs({
    required this.videoUrl,
    this.title,
  });

  final String videoUrl;
  final String? title;

  static String? httpsUrl(Object? value) {
    if (value is! String) return null;
    final url = Uri.tryParse(value.trim());
    if (url == null || url.scheme != 'https' ||
        url.host.isEmpty || url.userInfo.isNotEmpty) return null;
    return url.toString();
  }

  static Future<T?>? open<T>({
    required String videoUrl,
    String? title,
  }) {
    return Get.toNamed<T>(
      AppRoute.videoPlayerScreen,
      arguments: VideoPlayerArgs(
        videoUrl: videoUrl,
        title: title,
      ),
    );
  }
}

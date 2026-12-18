import 'package:dio/dio.dart';
import 'package:pler_to_pler_app/core/constants/api_constants.dart';

typedef PhotoUpload =
    Future<Response<dynamic>> Function(
      String path, {
      required MultipartFile file,
      required String fieldName,
    });

Future<String> uploadProfilePhoto(String path, PhotoUpload upload) async {
  final response = await upload(
    ApiConstants.uploadProfilePicture,
    file: await MultipartFile.fromFile(path),
    fieldName: 'profilePicture',
  );
  final body = response.data;
  final data = body is Map && body['success'] == true ? body['data'] : null;
  final photo = data is Map ? data['profilePicture'] : null;
  final uri = photo is String ? Uri.tryParse(photo) : null;
  if (uri == null || uri.scheme != 'https' || uri.host.isEmpty) {
    throw const FormatException('Profile upload did not return a photo URL.');
  }
  return uri.toString();
}

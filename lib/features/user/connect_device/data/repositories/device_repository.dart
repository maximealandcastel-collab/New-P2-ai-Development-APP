import 'package:pler_to_pler_app/core/constants/api_constants.dart';
import 'package:pler_to_pler_app/core/constants/app_constants.dart';
import 'package:pler_to_pler_app/core/exceptions/app_exceptions.dart';
import 'package:pler_to_pler_app/core/services/api_service.dart';
import 'package:pler_to_pler_app/core/services/cache_service.dart';
import 'package:pler_to_pler_app/features/user/connect_device/data/models/device_model.dart';

class DeviceRepository {
  DeviceRepository({
    required ApiService apiService,
    required CacheService cacheService,
  })  : _apiService = apiService,
        _cacheService = cacheService;

  final ApiService _apiService;
  final CacheService _cacheService;

  Future<List<DeviceModel>> getUserDevices() async {
    final owner = _owner;
    try {
      final response = await _apiService.get(ApiConstants.userDevices);
      if (owner != _owner) return [];
      final data = response.data['data'];
      final devices = _parseDevices(data);

      await saveCachedDevices(devices);
      return devices;
    } on AppException {
      rethrow;
    } catch (e) {
      throw UnknownException(e.toString());
    }
  }

  String? get _owner {
    final profile = _cacheService.get<Map<String, dynamic>>(AppConstants.cacheUserProfile);
    final id = (profile?['_id'] ?? profile?['id'])?.toString().trim();
    return id == null || id.isEmpty ? null : id;
  }

  List<DeviceModel> getCachedDevices() {
    final cached = _cacheService.get<Map<String, dynamic>>(AppConstants.cacheUserDevices);
    if (_owner == null || cached?['owner'] != _owner) return [];
    final items = cached?['devices'];
    if (items is! List) return [];
    return items.whereType<Map>().map((item) =>
        DeviceModel.fromJson(Map<String, dynamic>.from(item))).toList();
  }

  Future<void> saveCachedDevices(List<DeviceModel> devices) async {
    final owner = _owner;
    if (owner == null) return;
    await _cacheService.put(AppConstants.cacheUserDevices, {
      'owner': owner,
      'devices': devices.map((device) => device.toJson()).toList(),
    });
  }

  bool hasCache() => _owner != null &&
      _cacheService.get<Map<String, dynamic>>(AppConstants.cacheUserDevices)?['owner'] == _owner;

  List<DeviceModel> _parseDevices(dynamic data) {
    if (data is List) {
      return data
          .map((item) => DeviceModel.fromJson(item as Map<String, dynamic>))
          .toList();
    }

    if (data is Map<String, dynamic>) {
      final devices = data['devices'];
      if (devices is List) {
        return devices
            .map((item) => DeviceModel.fromJson(item as Map<String, dynamic>))
            .toList();
      }
    }

    return [];
  }

  Future<DeviceModel> pairDevice({
    required String name,
    required String serialNumber,
    String? macAddress,
    String? deviceType,
  }) async {
    try {
      final response = await _apiService.post(
        ApiConstants.pairDevice,
        data: {
          'name': name,
          'serialNumber': serialNumber,
          'macAddress': ?macAddress,
          'deviceType': ?deviceType,
        },
      );

      return DeviceModel.fromJson(response.data['data']);
    } on AppException {
      rethrow;
    } catch (e) {
      throw UnknownException(e.toString());
    }
  }

  Future<DeviceModel> updateDeviceStatus({
    required String deviceId,
    required bool isConnected,
  }) async {
    try {
      final response = await _apiService.patch(
        ApiConstants.deviceStatus(deviceId),
        data: {'isConnected': isConnected},
      );

      return DeviceModel.fromJson(response.data['data']);
    } on AppException {
      rethrow;
    } catch (e) {
      throw UnknownException(e.toString());
    }
  }

  Future<void> unpairDevice(String deviceId) async {
    try {
      await _apiService.delete(ApiConstants.unpairDevice(deviceId));
    } on AppException {
      rethrow;
    } catch (e) {
      throw UnknownException(e.toString());
    }
  }

  Future<Map<String, dynamic>> syncDeviceMetrics(String deviceId) async {
    try {
      final response = await _apiService.get(ApiConstants.deviceMetrics(deviceId));
      final data = response.data['data'];
      if (data is Map<String, dynamic>) return data;
      return {};
    } on AppException {
      rethrow;
    } catch (e) {
      throw UnknownException(e.toString());
    }
  }

  Future<void> postDeviceMetrics(
    String deviceId,
    Map<String, dynamic> metrics,
  ) async {
    try {
      await _apiService.post(
        ApiConstants.deviceMetrics(deviceId),
        data: metrics,
      );
    } on AppException {
      rethrow;
    } catch (e) {
      throw UnknownException(e.toString());
    }
  }
}

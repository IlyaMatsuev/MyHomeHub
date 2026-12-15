import { model } from 'mongoose';
import { DeviceBrand, DeviceType } from 'devices/interfaces';
import { TransportProtocol } from 'devices-control/interfaces';
import { DeviceConfig, DeviceConfigItemType } from 'device-configs/interfaces';
import { DeviceConfigSchema } from 'device-configs/schemas/device-config.schema';

// Mongoose drops the fields a schema does not declare, these cases check the item fields survive the trip to the database
describe('DeviceConfigSchema', () => {
    const DeviceConfigModel = model<DeviceConfig>('SchemaSpecDeviceConfig', DeviceConfigSchema);

    const createLockConfig = (): DeviceConfig =>
        new DeviceConfigModel({
            brand: DeviceBrand.ESP32,
            type: DeviceType.Lock,
            transportProtocol: TransportProtocol.Mqtt,
            commands: [{ label: 'Unlock', name: 'unlock', type: DeviceConfigItemType.Boolean, primary: true }],
            controls: [{ label: 'On', name: 'on', type: DeviceConfigItemType.Boolean }],
        });

    it('should keep the primary flag of a config item', () => {
        const config = createLockConfig().toObject();

        expect(config.commands[0].primary).toBe(true);
    });

    it('should default the primary flag of a config item to false', () => {
        const config = createLockConfig().toObject();

        expect(config.controls[0].primary).toBe(false);
    });
});

import mongoose from 'mongoose';

interface ILocation {
  name: string;
  address: string;
  location: {
    type: string;
    coordinates: number[];
  };
}

const LocationSchema = new mongoose.Schema<ILocation>({
  name: {
    type: String,
    required: true,
  },
  address: {
    type: String,
    required: true,
  },
  location: {
    type: {
      type: String,
      enum: ['Point'],
      default: 'Point',
    },
    coordinates: {
      type: [Number],
      required: true,
      index: '2dsphere',
    },
  },
});

// Add the 2dsphere index
LocationSchema.index({ location: '2dsphere' });

const Location = mongoose.model<ILocation>('Location', LocationSchema);

export default Location;
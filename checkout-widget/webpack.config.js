const path = require('path');

module.exports = {
  entry: './src/sdk/PaymentGateway.js',
  output: {
    filename: 'gateway.js',
    path: path.resolve(__dirname, 'dist'),
    // These lines are critical to make the class global
    library: 'PaymentGateway',
    libraryTarget: 'window',
    libraryExport: 'default'
  },
  mode: 'development'
};
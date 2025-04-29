const path = require('path');

module.exports = {
  entry: './src/index.js',
  output: {
    path: path.resolve(__dirname, 'dist'),
    filename: 'bundle.js',
  },
  mode: 'production', // or 'development'
  module: {
    rules: [
      {
        test: /\.m?js$/,
        exclude: /(node_modules)/,
        use: {
          loader: 'babel-loader',
          options: {
            presets: ['@babel/preset-env'],
          },
        },
      },
      {
        test: /\.html$/,
        loader: 'null-loader', // or any other appropriate loader to ignore HTML files
      },
      {
        test: /\.(jpg|jpeg|png|gif|eot|svg|ttf|woff|woff2|mp4)$/,
        loader: 'file-loader',
        options: {
          name: '[name].[ext]',
          outputPath: 'assets/',
        },
      },
      {
        test: /\.node$/,
        loader: 'raw-loader',
      },
      {
        test: /node_modules\/pg-cloudflare/,
        use: 'null-loader', // or 'ignore-loader' if installed
      }
    ],
  },
  resolve: {
    fallback: {
      http: false,
      https: false,
      os: false,
      zlib: false,
      stream: false,
      fs: false,
      path: false,
      crypto: false,
      assert: false,
      net: false,
      tls: false,
      child_process: false,
      nock: false,
      'mock-aws-s3': false,
      'node-gyp': false,
      npm: false,
      'aws-sdk': false,
      querystring: false,
      'pg-native': false,
      'cloudflare:sockets': false,
    },
  },
  target: 'node',
};

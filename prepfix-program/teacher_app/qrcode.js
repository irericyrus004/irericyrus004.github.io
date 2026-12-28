//---------------------------------------------------------------------
//
// QR Code Generator for JavaScript
//
// Copyright (c) 2009 Kazuhiko Arase
//
// URL: http://www.d-project.com/
//
// Licensed under the MIT license:
//  http://www.opensource.org/licenses/mit-license.php
//
// The word 'QR Code' is registered trademark of
// DENSO WAVE INCORPORATED
//  http://www.denso-wave.com/qrcode/faqpatent-e.html
//
//---------------------------------------------------------------------

var qrcode = function() {

  //---------------------------------------------------------------------
  // qrcode
  //---------------------------------------------------------------------

  /**
   * qrcode
   * @param typeNumber 1 to 40
   * @param errorCorrectionLevel 'L','M','Q','H'
   */
  var qrcode = function(typeNumber, errorCorrectionLevel) {

    var PAD0 = 0xEC;
    var PAD1 = 0x11;

    var _typeNumber = typeNumber;
    var _errorCorrectionLevel = QRErrorCorrectionLevel[errorCorrectionLevel];
    var _modules = null;
    var _moduleCount = 0;
    var _dataCache = null;
    var _dataList = [];

    var _this = {};

    var makeImpl = function(test, maskPattern) {

      _moduleCount = _typeNumber * 4 + 17;
      _modules = function(moduleCount) {
        var modules = new Array(moduleCount);
        for (var row = 0; row < moduleCount; row += 1) {
          modules[row] = new Array(moduleCount);
          for (var col = 0; col < moduleCount; col += 1) {
            modules[row][col] = null;
          }
        }
        return modules;
      }(_moduleCount);

      setupPositionProbePattern(0, 0);
      setupPositionProbePattern(_moduleCount - 7, 0);
      setupPositionProbePattern(0, _moduleCount - 7);
      setupPositionAdjustPattern();
      setupTimingPattern();
      setupTypeInfo(test, maskPattern);

      if (_typeNumber >= 7) {
        setupTypeNumber(test);
      }

      if (_dataCache == null) {
        _dataCache = createData(_typeNumber, _errorCorrectionLevel, _dataList);
      }

      mapData(_dataCache, maskPattern);
    };

    var setupPositionProbePattern = function(row, col) {

      for (var r = -1; r <= 7; r += 1) {

        if (row + r <= -1 || _moduleCount <= row + r) continue;

        for (var c = -1; c <= 7; c += 1) {

          if (col + c <= -1 || _moduleCount <= col + c) continue;

          if ( (0 <= r && r <= 6 && (c == 0 || c == 6) )
              || (0 <= c && c <= 6 && (r == 0 || r == 6) )
              || (2 <= r && r <= 4 && 2 <= c && c <= 4) ) {
            _modules[row + r][col + c] = true;
          } else {
            _modules[row + r][col + c] = false;
          }
        }
      }
    };

    var getBestMaskPattern = function() {

      var minLostPoint = 0;
      var pattern = 0;

      for (var i = 0; i < 8; i += 1) {

        makeImpl(true, i);

        var lostPoint = QRUtil.getLostPoint(_this);

        if (i == 0 || minLostPoint > lostPoint) {
          minLostPoint = lostPoint;
          pattern = i;
        }
      }

      return pattern;
    };

    var setupTimingPattern = function() {

      for (var r = 8; r < _moduleCount - 8; r += 1) {
        if (_modules[r][6] != null) {
          continue;
        }
        _modules[r][6] = (r % 2 == 0);
      }

      for (var c = 8; c < _moduleCount - 8; c += 1) {
        if (_modules[6][c] != null) {
          continue;
        }
        _modules[6][c] = (c % 2 == 0);
      }
    };

    var setupPositionAdjustPattern = function() {

      var pos = QRUtil.getPatternPosition(_typeNumber);

      for (var i = 0; i < pos.length; i += 1) {

        for (var j = 0; j < pos.length; j += 1) {

          var row = pos[i];
          var col = pos[j];

          if (_modules[row][col] != null) {
            continue;
          }

          for (var r = -2; r <= 2; r += 1) {

            for (var c = -2; c <= 2; c += 1) {

              if (r == -2 || r == 2 || c == -2 || c == 2
                  || (r == 0 && c == 0) ) {
                _modules[row + r][col + c] = true;
              } else {
                _modules[row + r][col + c] = false;
              }
            }
          }
        }
      }
    };

    var setupTypeNumber = function(test) {

      var bits = QRUtil.getBCHTypeNumber(_typeNumber);

      for (var i = 0; i < 18; i += 1) {
        var mod = (!test && ( (bits >> i) & 1) == 1);
        _modules[Math.floor(i / 3)][i % 3 + _moduleCount - 8 - 3] = mod;
      }

      for (var i = 0; i < 18; i += 1) {
        var mod = (!test && ( (bits >> i) & 1) == 1);
        _modules[i % 3 + _moduleCount - 8 - 3][Math.floor(i / 3)] = mod;
      }
    };

    var setupTypeInfo = function(test, maskPattern) {

      var data = (_errorCorrectionLevel << 3) | maskPattern;
      var bits = QRUtil.getBCHTypeInfo(data);

      // vertical
      for (var i = 0; i < 15; i += 1) {

        var mod = (!test && ( (bits >> i) & 1) == 1);

        if (i < 6) {
          _modules[i][8] = mod;
        } else if (i < 8) {
          _modules[i + 1][8] = mod;
        } else {
          _modules[_moduleCount - 15 + i][8] = mod;
        }
      }

      // horizontal
      for (var i = 0; i < 15; i += 1) {

        var mod = (!test && ( (bits >> i) & 1) == 1);

        if (i < 8) {
          _modules[8][_moduleCount - i - 1] = mod;
        } else if (i < 9) {
          _modules[8][15 - i - 1 + 1] = mod;
        } else {
          _modules[8][15 - i - 1] = mod;
        }
      }

      // fixed module
      _modules[_moduleCount - 8][8] = (!test);
    };

    var mapData = function(data, maskPattern) {

      var inc = -1;
      var row = _moduleCount - 1;
      var bitIndex = 7;
      var byteIndex = 0;
      var maskFunc = QRUtil.getMaskFunction(maskPattern);

      for (var col = _moduleCount - 1; col > 0; col -= 2) {

        if (col == 6) col -= 1;

        while (true) {

          for (var c = 0; c < 2; c += 1) {

            if (_modules[row][col - c] == null) {

              var dark = false;

              if (byteIndex < data.length) {
                dark = ( ( (data[byteIndex] >>> bitIndex) & 1) == 1);
              }

              var mask = maskFunc(row, col - c);

              if (mask) {
                dark = !dark;
              }

              _modules[row][col - c] = dark;
              bitIndex -= 1;

              if (bitIndex == -1) {
                byteIndex += 1;
                bitIndex = 7;
              }
            }
          }

          row += inc;

          if (row < 0 || _moduleCount <= row) {
            row -= inc;
            inc = -inc;
            break;
          }
        }
      }
    };

    var createBytes = function(buffer, rsBlocks) {

      var offset = 0;

      var maxDcCount = 0;
      var maxEcCount = 0;

      var dcdata = new Array(rsBlocks.length);
      var ecdata = new Array(rsBlocks.length);

      for (var r = 0; r < rsBlocks.length; r += 1) {

        var dcCount = rsBlocks[r].dataCount;
        var ecCount = rsBlocks[r].totalCount - dcCount;

        maxDcCount = Math.max(maxDcCount, dcCount);
        maxEcCount = Math.max(maxEcCount, ecCount);

        dcdata[r] = new Array(dcCount);

        for (var i = 0; i < dcdata[r].length; i += 1) {
          dcdata[r][i] = 0xff & buffer.getBuffer()[i + offset];
        }
        offset += dcCount;

        var rsPoly = QRUtil.getErrorCorrectPolynomial(ecCount);
        var rawPoly = qrPolynomial(dcdata[r], rsPoly.getLength() - 1);

        var modPoly = rawPoly.mod(rsPoly);
        ecdata[r] = new Array(rsPoly.getLength() - 1);
        for (var i = 0; i < ecdata[r].length; i += 1) {
          var modIndex = i + modPoly.getLength() - ecdata[r].length;
          ecdata[r][i] = (modIndex >= 0)? modPoly.getAt(modIndex) : 0;
        }
      }

      var totalCodeCount = 0;
      for (var i = 0; i < rsBlocks.length; i += 1) {
        totalCodeCount += rsBlocks[i].totalCount;
      }

      var data = new Array(totalCodeCount);
      var index = 0;

      for (var i = 0; i < maxDcCount; i += 1) {
        for (var r = 0; r < rsBlocks.length; r += 1) {
          if (i < dcdata[r].length) {
            data[index] = dcdata[r][i];
            index += 1;
          }
        }
      }

      for (var i = 0; i < maxEcCount; i += 1) {
        for (var r = 0; r < rsBlocks.length; r += 1) {
          if (i < ecdata[r].length) {
            data[index] = ecdata[r][i];
            index += 1;
          }
        }
      }

      return data;
    };

    var createData = function(typeNumber, errorCorrectionLevel, dataList) {

      var rsBlocks = QRRSBlock.getRSBlocks(typeNumber, errorCorrectionLevel);

      var buffer = qrBitBuffer();

      for (var i = 0; i < dataList.length; i += 1) {
        var data = dataList[i];
        buffer.put(data.getMode(), 4);
        buffer.put(data.getLength(), QRUtil.getLengthInBits(data.getMode(), typeNumber) );
        data.write(buffer);
      }

      // calc num max data.
      var totalDataCount = 0;
      for (var i = 0; i < rsBlocks.length; i += 1) {
        totalDataCount += rsBlocks[i].dataCount;
      }

      if (buffer.getLengthInBits() > totalDataCount * 8) {
        throw 'code length overflow. ('
          + buffer.getLengthInBits()
          + '>'
          + totalDataCount * 8
          + ')';
      }

      // end code
      if (buffer.getLengthInBits() + 4 <= totalDataCount * 8) {
        buffer.put(0, 4);
      }

      // padding
      while (buffer.getLengthInBits() % 8 != 0) {
        buffer.putBit(false);
      }

      // padding
      while (true) {

        if (buffer.getLengthInBits() >= totalDataCount * 8) {
          break;
        }
        buffer.put(PAD0, 8);

        if (buffer.getLengthInBits() >= totalDataCount * 8) {
          break;
        }
        buffer.put(PAD1, 8);
      }

      return createBytes(buffer, rsBlocks);
    };

    _this.addData = function(data, mode) {

      mode = mode || 'Byte';

      var newData = null;

      switch(mode) {
      case 'Numeric' :
        newData = qrNumber(data);
        break;
      case 'Alphanumeric' :
        newData = qrAlphaNum(data);
        break;
      case 'Byte' :
        newData = qr8BitByte(data);
        break;
      case 'Kanji' :
        newData = qrKanji(data);
        break;
      default :
        throw 'mode:' + mode;
      }

      _dataList.push(newData);
      _dataCache = null;
    };

    _this.isDark = function(row, col) {
      if (row < 0 || _moduleCount <= row || col < 0 || _moduleCount <= col) {
        throw row + ',' + col;
      }
      return _modules[row][col];
    };

    _this.getModuleCount = function() {
      return _moduleCount;
    };

    _this.make = function() {
      if (_typeNumber < 1) {
        var typeNumber = 1;

        for (; typeNumber < 40; typeNumber++) {
          var rsBlocks = QRRSBlock.getRSBlocks(typeNumber, _errorCorrectionLevel);
          var buffer = qrBitBuffer();

          for (var i = 0; i < _dataList.length; i++) {
            var data = _dataList[i];
            buffer.put(data.getMode(), 4);
            buffer.put(data.getLength(), QRUtil.getLengthInBits(data.getMode(), typeNumber) );
            data.write(buffer);
          }

          var totalDataCount = 0;
          for (var i = 0; i < rsBlocks.length; i++) {
            totalDataCount += rsBlocks[i].dataCount;
          }

          if (buffer.getLengthInBits() <= totalDataCount * 8) {
            break;
          }
        }

        _typeNumber = typeNumber;
      }

      makeImpl(false, getBestMaskPattern() );
    };

    _this.createTableTag = function(cellSize, margin) {

      cellSize = cellSize || 2;
      margin = (typeof margin == 'undefined')? cellSize * 4 : margin;

      var qrHtml = '';

      qrHtml += '<table style="';
      qrHtml += ' border-width: 0px; border-style: none;';
      qrHtml += ' border-collapse: collapse;';
      qrHtml += ' padding: 0px; margin: ' + margin + 'px;';
      qrHtml += '">';
      qrHtml += '<tbody>';

      for (var r = 0; r < _this.getModuleCount(); r += 1) {

        qrHtml += '<tr>';

        for (var c = 0; c < _this.getModuleCount(); c += 1) {
          qrHtml += '<td style="';
          qrHtml += ' border-width: 0px; border-style: none;';
          qrHtml += ' border-collapse: collapse;';
          qrHtml += ' padding: 0px; margin: 0px;';
          qrHtml += ' width: ' + cellSize + 'px;';
          qrHtml += ' height: ' + cellSize + 'px;';
          qrHtml += ' background-color: ';
          qrHtml += _this.isDark(r, c)? '#000000' : '#ffffff';
          qrHtml += ';';
          qrHtml += '"/>';
        }

        qrHtml += '</tr>';
      }

      qrHtml += '</tbody>';
      qrHtml += '</table>';

      return qrHtml;
    };

    _this.createSvgTag = function(cellSize, margin, alt, title) {

      var opts = {};
      if (typeof arguments[0] == 'object') {
        // Called by options.
        opts = arguments[0];
        // overwrite cellSize and margin.
        cellSize = opts.cellSize;
        margin = opts.margin;
        alt = opts.alt;
        title = opts.title;
      }

      cellSize = cellSize || 2;
      margin = (typeof margin == 'undefined')? cellSize * 4 : margin;

      // Compose alt property surrogate
      alt = (typeof alt === 'string') ? {text: alt} : alt || {};
      alt.text = alt.text || null;
      alt.id = (alt.text) ? alt.id || 'qrcode-description' : null;

      // Compose title property surrogate
      title = (typeof title === 'string') ? {text: title} : title || {};
      title.text = title.text || null;
      title.id = (title.text) ? title.id || 'qrcode-title' : null;

      var size = _this.getModuleCount() * cellSize + margin * 2;
      var c, mc, r, mr, qrSvg='', rect;

      rect = 'l' + cellSize + ',0 0,' + cellSize +
        ' -' + cellSize + ',0 0,-' + cellSize + 'z ';

      qrSvg += '<svg version="1.1" xmlns="http://www.w3.org/2000/svg"';
      qrSvg += !opts.scalable ? ' width="' + size + 'px" height="' + size + 'px"' : '';
      qrSvg += ' viewBox="0 0 ' + size + ' ' + size + '" ';
      qrSvg += ' preserveAspectRatio="xMinYMin meet"';
      qrSvg += (title.text || alt.text) ? ' role="img" aria-labelledby="' +
          escapeXml([title.id, alt.id].join(' ').trim() ) + '"' : '';
      qrSvg += '>';
      qrSvg += (title.text) ? '<title id="' + escapeXml(title.id) + '">' +
          escapeXml(title.text) + '</title>' : '';
      qrSvg += (alt.text) ? '<description id="' + escapeXml(alt.id) + '">' +
          escapeXml(alt.text) + '</description>' : '';
      qrSvg += '<rect width="100%" height="100%" fill="white" cx="0" cy="0"/>';
      qrSvg += '<path d="';

      for (r = 0; r < _this.getModuleCount(); r += 1) {
        mr = r * cellSize + margin;
        for (c = 0; c < _this.getModuleCount(); c += 1) {
          if (_this.isDark(r, c) ) {
            mc = c*cellSize+margin;
            qrSvg += 'M' + mc + ',' + mr + rect;
          }
        }
      }

      qrSvg += '" stroke="transparent" fill="black"/>';
      qrSvg += '</svg>';

      return qrSvg;
    };

    _this.createDataURL = function(cellSize, margin) {

      cellSize = cellSize || 2;
      margin = (typeof margin == 'undefined')? cellSize * 4 : margin;

      var size = _this.getModuleCount() * cellSize + margin * 2;
      var min = margin;
      var max = size - margin;

      return createDataURL(size, size, function(x, y) {
        if (min <= x && x < max && min <= y && y < max) {
          var c = Math.floor( (x - min) / cellSize);
          var r = Math.floor( (y - min) / cellSize);
          return _this.isDark(r, c)? 0 : 1;
        } else {
          return 1;
        }
      } );
    };

    _this.createImgTag = function(cellSize, margin, alt) {

      cellSize = cellSize || 2;
      margin = (typeof margin == 'undefined')? cellSize * 4 : margin;

      var size = _this.getModuleCount() * cellSize + margin * 2;

      var img = '';
      img += '<img';
      img += '\u0020src="';
      img += _this.createDataURL(cellSize, margin);
      img += '"';
      img += '\u0020width="';
      img += size;
      img += '"';
      img += '\u0020height="';
      img += size;
      img += '"';
      if (alt) {
        img += '\u0020alt="';
        img += escapeXml(alt);
        img += '"';
      }
      img += '/>';

      return img;
    };

    var escapeXml = function(s) {
      var escaped = '';
      for (var i = 0; i < s.length; i += 1) {
        var c = s.charAt(i);
        switch(c) {
        case '<': escaped += '&lt;'; break;
        case '>': escaped += '&gt;'; break;
        case '&': escaped += '&amp;'; break;
        case '"': escaped += '&quot;'; break;
        default : escaped += c; break;
        }
      }
      return escaped;
    };

    var _createHalfASCII = function(margin) {
      var cellSize = 1;
      margin = (typeof margin == 'undefined')? cellSize * 2 : margin;

      var size = _this.getModuleCount() * cellSize + margin * 2;
      var min = margin;
      var max = size - margin;

      var y, x, r1, r2, p;

      var blocks = {
        '██': '█',
        '█ ': '▀',
        ' █': '▄',
        '  ': ' '
      };

      var blocksLastLineNoMargin = {
        '██': '▀',
        '█ ': '▀',
        ' █': ' ',
        '  ': ' '
      };

      var ascii = '';
      for (y = 0; y < size; y += 2) {
        r1 = Math.floor((y - min) / cellSize);
        r2 = Math.floor((y + 1 - min) / cellSize);
        for (x = 0; x < size; x += 1) {
          p = '█';

          if (min <= x && x < max && min <= y && y < max && _this.isDark(r1, Math.floor((x - min) / cellSize))) {
            p = ' ';
          }

          if (min <= x && x < max && min <= y+1 && y+1 < max && _this.isDark(r2, Math.floor((x - min) / cellSize))) {
            p += ' ';
          }
          else {
            p += '█';
          }

          // Output 2 characters per pixel, to create full square. 1 character per pixels gives only half width of square.
          ascii += (margin < 1 && y+1 >= max) ? blocksLastLineNoMargin[p] : blocks[p];
        }

        ascii += '\n';
      }

      if (size % 2 && margin > 0) {
        return ascii.substring(0, ascii.length - size - 1) + Array(size+1).join('▀');
      }

      return ascii.substring(0, ascii.length-1);
    };

    _this.createASCII = function(cellSize, margin) {
      cellSize = cellSize || 1;

      if (cellSize < 2) {
        return _createHalfASCII(margin);
      }

      cellSize -= 1;
      margin = (typeof margin == 'undefined')? cellSize * 2 : margin;

      var size = _this.getModuleCount() * cellSize + margin * 2;
      var min = margin;
      var max = size - margin;

      var y, x, r, p;

      var white = Array(cellSize+1).join('██');
      var black = Array(cellSize+1).join('  ');

      var ascii = '';
      var line = '';
      for (y = 0; y < size; y += 1) {
        r = Math.floor( (y - min) / cellSize);
        line = '';
        for (x = 0; x < size; x += 1) {
          p = 1;

          if (min <= x && x < max && min <= y && y < max && _this.isDark(r, Math.floor((x - min) / cellSize))) {
            p = 0;
          }

          // Output 2 characters per pixel, to create full square. 1 character per pixels gives only half width of square.
          line += p ? white : black;
        }

        for (r = 0; r < cellSize; r += 1) {
          ascii += line + '\n';
        }
      }

      return ascii.substring(0, ascii.length-1);
    };

    _this.renderTo2dContext = function(context, cellSize) {
      cellSize = cellSize || 2;
      var length = _this.getModuleCount();
      for (var row = 0; row < length; row++) {
        for (var col = 0; col < length; col++) {
          context.fillStyle = _this.isDark(row, col) ? 'black' : 'white';
          context.fillRect(row * cellSize, col * cellSize, cellSize, cellSize);
        }
      }
    }

    return _this;
  };

  //---------------------------------------------------------------------
  // qrcode.stringToBytes
  //---------------------------------------------------------------------

  qrcode.stringToBytesFuncs = {
    'default' : function(s) {
      var bytes = [];
      for (var i = 0; i < s.length; i += 1) {
        var c = s.charCodeAt(i);
        bytes.push(c & 0xff);
      }
      return bytes;
    }
  };

  qrcode.stringToBytes = qrcode.stringToBytesFuncs['default'];

  //---------------------------------------------------------------------
  // qrcode.createStringToBytes
  //---------------------------------------------------------------------

  /**
   * @param unicodeData base64 string of byte array.
   * [16bit Unicode],[16bit Bytes], ...
   * @param numChars
   */
  qrcode.createStringToBytes = function(unicodeData, numChars) {

    // create conversion map.

    var unicodeMap = function() {

      var bin = base64DecodeInputStream(unicodeData);
      var read = function() {
        var b = bin.read();
        if (b == -1) throw 'eof';
        return b;
      };

      var count = 0;
      var unicodeMap = {};
      while (true) {
        var b0 = bin.read();
        if (b0 == -1) break;
        var b1 = read();
        var b2 = read();
        var b3 = read();
        var k = String.fromCharCode( (b0 << 8) | b1);
        var v = (b2 << 8) | b3;
        unicodeMap[k] = v;
        count += 1;
      }
      if (count != numChars) {
        throw count + ' != ' + numChars;
      }

      return unicodeMap;
    }();

    var unknownChar = '?'.charCodeAt(0);

    return function(s) {
      var bytes = [];
      for (var i = 0; i < s.length; i += 1) {
        var c = s.charCodeAt(i);
        if (c < 128) {
          bytes.push(c);
        } else {
          var b = unicodeMap[s.charAt(i)];
          if (typeof b == 'number') {
            if ( (b & 0xff) == b) {
              // 1byte
              bytes.push(b);
            } else {
              // 2bytes
              bytes.push(b >>> 8);
              bytes.push(b & 0xff);
            }
          } else {
            bytes.push(unknownChar);
          }
        }
      }
      return bytes;
    };
  };

  //---------------------------------------------------------------------
  // QRMode
  //---------------------------------------------------------------------

  var QRMode = {
    MODE_NUMBER :    1 << 0,
    MODE_ALPHA_NUM : 1 << 1,
    MODE_8BIT_BYTE : 1 << 2,
    MODE_KANJI :     1 << 3
  };

  //---------------------------------------------------------------------
  // QRErrorCorrectionLevel
  //---------------------------------------------------------------------

  var QRErrorCorrectionLevel = {
    L : 1,
    M : 0,
    Q : 3,
    H : 2
  };

  //---------------------------------------------------------------------
  // QRMaskPattern
  //---------------------------------------------------------------------

  var QRMaskPattern = {
    PATTERN000 : 0,
    PATTERN001 : 1,
    PATTERN010 : 2,
    PATTERN011 : 3,
    PATTERN100 : 4,
    PATTERN101 : 5,
    PATTERN110 : 6,
    PATTERN111 : 7
  };

  //---------------------------------------------------------------------
  // QRUtil
  //---------------------------------------------------------------------

  var QRUtil = function() {

    var PATTERN_POSITION_TABLE = [
      [],
      [6, 18],
      [6, 22],
      [6, 26],
      [6, 30],
      [6, 34],
      [6, 22, 38],
      [6, 24, 42],
      [6, 26, 46],
      [6, 28, 50],
      [6, 30, 54],
      [6, 32, 58],
      [6, 34, 62],
      [6, 26, 46, 66],
      [6, 26, 48, 70],
      [6, 26, 50, 74],
      [6, 30, 54, 78],
      [6, 30, 56, 82],
      [6, 30, 58, 86],
      [6, 34, 62, 90],
      [6, 28, 50, 72, 94],
      [6, 26, 50, 74, 98],
      [6, 30, 54, 78, 102],
      [6, 28, 54, 80, 106],
      [6, 32, 58, 84, 110],
      [6, 30, 58, 86, 114],
      [6, 34, 62, 90, 118],
      [6, 26, 50, 74, 98, 122],
      [6, 30, 54, 78, 102, 126],
      [6, 26, 52, 78, 104, 130],
      [6, 30, 56, 82, 108, 134],
      [6, 34, 60, 86, 112, 138],
      [6, 30, 58, 86, 114, 142],
      [6, 34, 62, 90, 118, 146],
      [6, 30, 54, 78, 102, 126, 150],
      [6, 24, 50, 76, 102, 128, 154],
      [6, 28, 54, 80, 106, 132, 158],
      [6, 32, 58, 84, 110, 136, 162],
      [6, 26, 54, 82, 110, 138, 166],
      [6, 30, 58, 86, 114, 142, 170]
    ];
    var G15 = (1 << 10) | (1 << 8) | (1 << 5) | (1 << 4) | (1 << 2) | (1 << 1) | (1 << 0);
    var G18 = (1 << 12) | (1 << 11) | (1 << 10) | (1 << 9) | (1 << 8) | (1 << 5) | (1 << 2) | (1 << 0);
    var G15_MASK = (1 << 14) | (1 << 12) | (1 << 10) | (1 << 4) | (1 << 1);

    var _this = {};

    var getBCHDigit = function(data) {
      var digit = 0;
      while (data != 0) {
        digit += 1;
        data >>>= 1;
      }
      return digit;
    };

    _this.getBCHTypeInfo = function(data) {
      var d = data << 10;
      while (getBCHDigit(d) - getBCHDigit(G15) >= 0) {
        d ^= (G15 << (getBCHDigit(d) - getBCHDigit(G15) ) );
      }
      return ( (data << 10) | d) ^ G15_MASK;
    };

    _this.getBCHTypeNumber = function(data) {
      var d = data << 12;
      while (getBCHDigit(d) - getBCHDigit(G18) >= 0) {
        d ^= (G18 << (getBCHDigit(d) - getBCHDigit(G18) ) );
      }
      return (data << 12) | d;
    };

    _this.getPatternPosition = function(typeNumber) {
      return PATTERN_POSITION_TABLE[typeNumber - 1];
    };

    _this.getMaskFunction = function(maskPattern) {

      switch (maskPattern) {

      case QRMaskPattern.PATTERN000 :
        return function(i, j) { return (i + j) % 2 == 0; };
      case QRMaskPattern.PATTERN001 :
        return function(i, j) { return i % 2 == 0; };
      case QRMaskPattern.PATTERN010 :
        return function(i, j) { return j % 3 == 0; };
      case QRMaskPattern.PATTERN011 :
        return function(i, j) { return (i + j) % 3 == 0; };
      case QRMaskPattern.PATTERN100 :
        return function(i, j) { return (Math.floor(i / 2) + Math.floor(j / 3) ) % 2 == 0; };
      case QRMaskPattern.PATTERN101 :
        return function(i, j) { return (i * j) % 2 + (i * j) % 3 == 0; };
      case QRMaskPattern.PATTERN110 :
        return function(i, j) { return ( (i * j) % 2 + (i * j) % 3) % 2 == 0; };
      case QRMaskPattern.PATTERN111 :
        return function(i, j) { return ( (i * j) % 3 + (i + j) % 2) % 2 == 0; };

      default :
        throw 'bad maskPattern:' + maskPattern;
      }
    };

    _this.getErrorCorrectPolynomial = function(errorCorrectLength) {
      var a = qrPolynomial([1], 0);
      for (var i = 0; i < errorCorrectLength; i += 1) {
        a = a.multiply(qrPolynomial([1, QRMath.gexp(i)], 0) );
      }
      return a;
    };

    _this.getLengthInBits = function(mode, type) {

      if (1 <= type && type < 10) {

        // 1 - 9

        switch(mode) {
        case QRMode.MODE_NUMBER    : return 10;
        case QRMode.MODE_ALPHA_NUM : return 9;
        case QRMode.MODE_8BIT_BYTE : return 8;
        case QRMode.MODE_KANJI     : return 8;
        default :
          throw 'mode:' + mode;
        }

      } else if (type < 27) {

        // 10 - 26

        switch(mode) {
        case QRMode.MODE_NUMBER    : return 12;
        case QRMode.MODE_ALPHA_NUM : return 11;
        case QRMode.MODE_8BIT_BYTE : return 16;
        case QRMode.MODE_KANJI     : return 10;
        default :
          throw 'mode:' + mode;
        }

      } else if (type < 41) {

        // 27 - 40

        switch(mode) {
        case QRMode.MODE_NUMBER    : return 14;
        case QRMode.MODE_ALPHA_NUM : return 13;
        case QRMode.MODE_8BIT_BYTE : return 16;
        case QRMode.MODE_KANJI     : return 12;
        default :
          throw 'mode:' + mode;
        }

      } else {
        throw 'type:' + type;
      }
    };

    _this.getLostPoint = function(qrcode) {

      var moduleCount = qrcode.getModuleCount();

      var lostPoint = 0;

      // LEVEL1

      for (var row = 0; row < moduleCount; row += 1) {
        for (var col = 0; col < moduleCount; col += 1) {

          var sameCount = 0;
          var dark = qrcode.isDark(row, col);

          for (var r = -1; r <= 1; r += 1) {

            if (row + r < 0 || moduleCount <= row + r) {
              continue;
            }

            for (var c = -1; c <= 1; c += 1) {

              if (col + c < 0 || moduleCount <= col + c) {
                continue;
              }

              if (r == 0 && c == 0) {
                continue;
              }

              if (dark == qrcode.isDark(row + r, col + c) ) {
                sameCount += 1;
              }
            }
          }

          if (sameCount > 5) {
            lostPoint += (3 + sameCount - 5);
          }
        }
      };

      // LEVEL2

      for (var row = 0; row < moduleCount - 1; row += 1) {
        for (var col = 0; col < moduleCount - 1; col += 1) {
          var count = 0;
          if (qrcode.isDark(row, col) ) count += 1;
          if (qrcode.isDark(row + 1, col) ) count += 1;
          if (qrcode.isDark(row, col + 1) ) count += 1;
          if (qrcode.isDark(row + 1, col + 1) ) count += 1;
          if (count == 0 || count == 4) {
            lostPoint += 3;
          }
        }
      }

      // LEVEL3

      for (var row = 0; row < moduleCount; row += 1) {
        for (var col = 0; col < moduleCount - 6; col += 1) {
          if (qrcode.isDark(row, col)
              && !qrcode.isDark(row, col + 1)
              &&  qrcode.isDark(row, col + 2)
              &&  qrcode.isDark(row, col + 3)
              &&  qrcode.isDark(row, col + 4)
              && !qrcode.isDark(row, col + 5)
              &&  qrcode.isDark(row, col + 6) ) {
            lostPoint += 40;
          }
        }
      }

      for (var col = 0; col < moduleCount; col += 1) {
        for (var row = 0; row < moduleCount - 6; row += 1) {
          if (qrcode.isDark(row, col)
              && !qrcode.isDark(row + 1, col)
              &&  qrcode.isDark(row + 2, col)
              &&  qrcode.isDark(row + 3, col)
              &&  qrcode.isDark(row + 4, col)
              && !qrcode.isDark(row + 5, col)
              &&  qrcode.isDark(row + 6, col) ) {
            lostPoint += 40;
          }
        }
      }

      // LEVEL4

      var darkCount = 0;

      for (var col = 0; col < moduleCount; col += 1) {
        for (var row = 0; row < moduleCount; row += 1) {
          if (qrcode.isDark(row, col) ) {
            darkCount += 1;
          }
        }
      }

      var ratio = Math.abs(100 * darkCount / moduleCount / moduleCount - 50) / 5;
      lostPoint += ratio * 10;

      return lostPoint;
    };

    return _this;
  }();

  //---------------------------------------------------------------------
  // QRMath
  //---------------------------------------------------------------------

  var QRMath = function() {

    var EXP_TABLE = new Array(256);
    var LOG_TABLE = new Array(256);

    // initialize tables
    for (var i = 0; i < 8; i += 1) {
      EXP_TABLE[i] = 1 << i;
    }
    for (var i = 8; i < 256; i += 1) {
      EXP_TABLE[i] = EXP_TABLE[i - 4]
        ^ EXP_TABLE[i - 5]
        ^ EXP_TABLE[i - 6]
        ^ EXP_TABLE[i - 8];
    }
    for (var i = 0; i < 255; i += 1) {
      LOG_TABLE[EXP_TABLE[i] ] = i;
    }

    var _this = {};

    _this.glog = function(n) {

      if (n < 1) {
        throw 'glog(' + n + ')';
      }

      return LOG_TABLE[n];
    };

    _this.gexp = function(n) {

      while (n < 0) {
        n += 255;
      }

      while (n >= 256) {
        n -= 255;
      }

      return EXP_TABLE[n];
    };

    return _this;
  }();

  //---------------------------------------------------------------------
  // qrPolynomial
  //---------------------------------------------------------------------

  function qrPolynomial(num, shift) {

    if (typeof num.length == 'undefined') {
      throw num.length + '/' + shift;
    }

    var _num = function() {
      var offset = 0;
      while (offset < num.length && num[offset] == 0) {
        offset += 1;
      }
      var _num = new Array(num.length - offset + shift);
      for (var i = 0; i < num.length - offset; i += 1) {
        _num[i] = num[i + offset];
      }
      return _num;
    }();

    var _this = {};

    _this.getAt = function(index) {
      return _num[index];
    };

    _this.getLength = function() {
      return _num.length;
    };

    _this.multiply = function(e) {

      var num = new Array(_this.getLength() + e.getLength() - 1);

      for (var i = 0; i < _this.getLength(); i += 1) {
        for (var j = 0; j < e.getLength(); j += 1) {
          num[i + j] ^= QRMath.gexp(QRMath.glog(_this.getAt(i) ) + QRMath.glog(e.getAt(j) ) );
        }
      }

      return qrPolynomial(num, 0);
    };

    _this.mod = function(e) {

      if (_this.getLength() - e.getLength() < 0) {
        return _this;
      }

      var ratio = QRMath.glog(_this.getAt(0) ) - QRMath.glog(e.getAt(0) );

      var num = new Array(_this.getLength() );
      for (var i = 0; i < _this.getLength(); i += 1) {
        num[i] = _this.getAt(i);
      }

      for (var i = 0; i < e.getLength(); i += 1) {
        num[i] ^= QRMath.gexp(QRMath.glog(e.getAt(i) ) + ratio);
      }

      // recursive call
      return qrPolynomial(num, 0).mod(e);
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // QRRSBlock
  //---------------------------------------------------------------------

  var QRRSBlock = function() {

    var RS_BLOCK_TABLE = [

      // L
      // M
      // Q
      // H

      // 1
      [1, 26, 19],
      [1, 26, 16],
      [1, 26, 13],
      [1, 26, 9],

      // 2
      [1, 44, 34],
      [1, 44, 28],
      [1, 44, 22],
      [1, 44, 16],

      // 3
      [1, 70, 55],
      [1, 70, 44],
      [2, 35, 17],
      [2, 35, 13],

      // 4
      [1, 100, 80],
      [2, 50, 32],
      [2, 50, 24],
      [4, 25, 9],

      // 5
      [1, 134, 108],
      [2, 67, 43],
      [2, 33, 15, 2, 34, 16],
      [2, 33, 11, 2, 34, 12],

      // 6
      [2, 86, 68],
      [4, 43, 27],
      [4, 43, 19],
      [4, 43, 15],

      // 7
      [2, 98, 78],
      [4, 49, 31],
      [2, 32, 14, 4, 33, 15],
      [4, 39, 13, 1, 40, 14],

      // 8
      [2, 121, 97],
      [2, 60, 38, 2, 61, 39],
      [4, 40, 18, 2, 41, 19],
      [4, 40, 14, 2, 41, 15],

      // 9
      [2, 146, 116],
      [3, 58, 36, 2, 59, 37],
      [4, 36, 16, 4, 37, 17],
      [4, 36, 12, 4, 37, 13],

      // 10
      [2, 86, 68, 2, 87, 69],
      [4, 69, 43, 1, 70, 44],
      [6, 43, 19, 2, 44, 20],
      [6, 43, 15, 2, 44, 16],

      // 11
      [4, 101, 81],
      [1, 80, 50, 4, 81, 51],
      [4, 50, 22, 4, 51, 23],
      [3, 36, 12, 8, 37, 13],

      // 12
      [2, 116, 92, 2, 117, 93],
      [6, 58, 36, 2, 59, 37],
      [4, 46, 20, 6, 47, 21],
      [7, 42, 14, 4, 43, 15],

      // 13
      [4, 133, 107],
      [8, 59, 37, 1, 60, 38],
      [8, 44, 20, 4, 45, 21],
      [12, 33, 11, 4, 34, 12],

      // 14
      [3, 145, 115, 1, 146, 116],
      [4, 64, 40, 5, 65, 41],
      [11, 36, 16, 5, 37, 17],
      [11, 36, 12, 5, 37, 13],

      // 15
      [5, 109, 87, 1, 110, 88],
      [5, 65, 41, 5, 66, 42],
      [5, 54, 24, 7, 55, 25],
      [11, 36, 12, 7, 37, 13],

      // 16
      [5, 122, 98, 1, 123, 99],
      [7, 73, 45, 3, 74, 46],
      [15, 43, 19, 2, 44, 20],
      [3, 45, 15, 13, 46, 16],

      // 17
      [1, 135, 107, 5, 136, 108],
      [10, 74, 46, 1, 75, 47],
      [1, 50, 22, 15, 51, 23],
      [2, 42, 14, 17, 43, 15],

      // 18
      [5, 150, 120, 1, 151, 121],
      [9, 69, 43, 4, 70, 44],
      [17, 50, 22, 1, 51, 23],
      [2, 42, 14, 19, 43, 15],

      // 19
      [3, 141, 113, 4, 142, 114],
      [3, 70, 44, 11, 71, 45],
      [17, 47, 21, 4, 48, 22],
      [9, 39, 13, 16, 40, 14],

      // 20
      [3, 135, 107, 5, 136, 108],
      [3, 67, 41, 13, 68, 42],
      [15, 54, 24, 5, 55, 25],
      [15, 43, 15, 10, 44, 16],

      // 21
      [4, 144, 116, 4, 145, 117],
      [17, 68, 42],
      [17, 50, 22, 6, 51, 23],
      [19, 46, 16, 6, 47, 17],

      // 22
      [2, 139, 111, 7, 140, 112],
      [17, 74, 46],
      [7, 54, 24, 16, 55, 25],
      [34, 37, 13],

      // 23
      [4, 151, 121, 5, 152, 122],
      [4, 75, 47, 14, 76, 48],
      [11, 54, 24, 14, 55, 25],
      [16, 45, 15, 14, 46, 16],

      // 24
      [6, 147, 117, 4, 148, 118],
      [6, 73, 45, 14, 74, 46],
      [11, 54, 24, 16, 55, 25],
      [30, 46, 16, 2, 47, 17],

      // 25
      [8, 132, 106, 4, 133, 107],
      [8, 75, 47, 13, 76, 48],
      [7, 54, 24, 22, 55, 25],
      [22, 45, 15, 13, 46, 16],

      // 26
      [10, 142, 114, 2, 143, 115],
      [19, 74, 46, 4, 75, 47],
      [28, 50, 22, 6, 51, 23],
      [33, 46, 16, 4, 47, 17],

      // 27
      [8, 152, 122, 4, 153, 123],
      [22, 73, 45, 3, 74, 46],
      [8, 53, 23, 26, 54, 24],
      [12, 45, 15, 28, 46, 16],

      // 28
      [3, 147, 117, 10, 148, 118],
      [3, 73, 45, 23, 74, 46],
      [4, 54, 24, 31, 55, 25],
      [11, 45, 15, 31, 46, 16],

      // 29
      [7, 146, 116, 7, 147, 117],
      [21, 73, 45, 7, 74, 46],
      [1, 53, 23, 37, 54, 24],
      [19, 45, 15, 26, 46, 16],

      // 30
      [5, 145, 115, 10, 146, 116],
      [19, 75, 47, 10, 76, 48],
      [15, 54, 24, 25, 55, 25],
      [23, 45, 15, 25, 46, 16],

      // 31
      [13, 145, 115, 3, 146, 116],
      [2, 74, 46, 29, 75, 47],
      [42, 54, 24, 1, 55, 25],
      [23, 45, 15, 28, 46, 16],

      // 32
      [17, 145, 115],
      [10, 74, 46, 23, 75, 47],
      [10, 54, 24, 35, 55, 25],
      [19, 45, 15, 35, 46, 16],

      // 33
      [17, 145, 115, 1, 146, 116],
      [14, 74, 46, 21, 75, 47],
      [29, 54, 24, 19, 55, 25],
      [11, 45, 15, 46, 46, 16],

      // 34
      [13, 145, 115, 6, 146, 116],
      [14, 74, 46, 23, 75, 47],
      [44, 54, 24, 7, 55, 25],
      [59, 46, 16, 1, 47, 17],

      // 35
      [12, 151, 121, 7, 152, 122],
      [12, 75, 47, 26, 76, 48],
      [39, 54, 24, 14, 55, 25],
      [22, 45, 15, 41, 46, 16],

      // 36
      [6, 151, 121, 14, 152, 122],
      [6, 75, 47, 34, 76, 48],
      [46, 54, 24, 10, 55, 25],
      [2, 45, 15, 64, 46, 16],

      // 37
      [17, 152, 122, 4, 153, 123],
      [29, 74, 46, 14, 75, 47],
      [49, 54, 24, 10, 55, 25],
      [24, 45, 15, 46, 46, 16],

      // 38
      [4, 152, 122, 18, 153, 123],
      [13, 74, 46, 32, 75, 47],
      [48, 54, 24, 14, 55, 25],
      [42, 45, 15, 32, 46, 16],

      // 39
      [20, 147, 117, 4, 148, 118],
      [40, 75, 47, 7, 76, 48],
      [43, 54, 24, 22, 55, 25],
      [10, 45, 15, 67, 46, 16],

      // 40
      [19, 148, 118, 6, 149, 119],
      [18, 75, 47, 31, 76, 48],
      [34, 54, 24, 34, 55, 25],
      [20, 45, 15, 61, 46, 16]
    ];

    var qrRSBlock = function(totalCount, dataCount) {
      var _this = {};
      _this.totalCount = totalCount;
      _this.dataCount = dataCount;
      return _this;
    };

    var _this = {};

    var getRsBlockTable = function(typeNumber, errorCorrectionLevel) {

      switch(errorCorrectionLevel) {
      case QRErrorCorrectionLevel.L :
        return RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 0];
      case QRErrorCorrectionLevel.M :
        return RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 1];
      case QRErrorCorrectionLevel.Q :
        return RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 2];
      case QRErrorCorrectionLevel.H :
        return RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 3];
      default :
        return undefined;
      }
    };

    _this.getRSBlocks = function(typeNumber, errorCorrectionLevel) {

      var rsBlock = getRsBlockTable(typeNumber, errorCorrectionLevel);

      if (typeof rsBlock == 'undefined') {
        throw 'bad rs block @ typeNumber:' + typeNumber +
            '/errorCorrectionLevel:' + errorCorrectionLevel;
      }

      var length = rsBlock.length / 3;

      var list = [];

      for (var i = 0; i < length; i += 1) {

        var count = rsBlock[i * 3 + 0];
        var totalCount = rsBlock[i * 3 + 1];
        var dataCount = rsBlock[i * 3 + 2];

        for (var j = 0; j < count; j += 1) {
          list.push(qrRSBlock(totalCount, dataCount) );
        }
      }

      return list;
    };

    return _this;
  }();

  //---------------------------------------------------------------------
  // qrBitBuffer
  //---------------------------------------------------------------------

  var qrBitBuffer = function() {

    var _buffer = [];
    var _length = 0;

    var _this = {};

    _this.getBuffer = function() {
      return _buffer;
    };

    _this.getAt = function(index) {
      var bufIndex = Math.floor(index / 8);
      return ( (_buffer[bufIndex] >>> (7 - index % 8) ) & 1) == 1;
    };

    _this.put = function(num, length) {
      for (var i = 0; i < length; i += 1) {
        _this.putBit( ( (num >>> (length - i - 1) ) & 1) == 1);
      }
    };

    _this.getLengthInBits = function() {
      return _length;
    };

    _this.putBit = function(bit) {

      var bufIndex = Math.floor(_length / 8);
      if (_buffer.length <= bufIndex) {
        _buffer.push(0);
      }

      if (bit) {
        _buffer[bufIndex] |= (0x80 >>> (_length % 8) );
      }

      _length += 1;
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // qrNumber
  //---------------------------------------------------------------------

  var qrNumber = function(data) {

    var _mode = QRMode.MODE_NUMBER;
    var _data = data;

    var _this = {};

    _this.getMode = function() {
      return _mode;
    };

    _this.getLength = function(buffer) {
      return _data.length;
    };

    _this.write = function(buffer) {

      var data = _data;

      var i = 0;

      while (i + 2 < data.length) {
        buffer.put(strToNum(data.substring(i, i + 3) ), 10);
        i += 3;
      }

      if (i < data.length) {
        if (data.length - i == 1) {
          buffer.put(strToNum(data.substring(i, i + 1) ), 4);
        } else if (data.length - i == 2) {
          buffer.put(strToNum(data.substring(i, i + 2) ), 7);
        }
      }
    };

    var strToNum = function(s) {
      var num = 0;
      for (var i = 0; i < s.length; i += 1) {
        num = num * 10 + chatToNum(s.charAt(i) );
      }
      return num;
    };

    var chatToNum = function(c) {
      if ('0' <= c && c <= '9') {
        return c.charCodeAt(0) - '0'.charCodeAt(0);
      }
      throw 'illegal char :' + c;
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // qrAlphaNum
  //---------------------------------------------------------------------

  var qrAlphaNum = function(data) {

    var _mode = QRMode.MODE_ALPHA_NUM;
    var _data = data;

    var _this = {};

    _this.getMode = function() {
      return _mode;
    };

    _this.getLength = function(buffer) {
      return _data.length;
    };

    _this.write = function(buffer) {

      var s = _data;

      var i = 0;

      while (i + 1 < s.length) {
        buffer.put(
          getCode(s.charAt(i) ) * 45 +
          getCode(s.charAt(i + 1) ), 11);
        i += 2;
      }

      if (i < s.length) {
        buffer.put(getCode(s.charAt(i) ), 6);
      }
    };

    var getCode = function(c) {

      if ('0' <= c && c <= '9') {
        return c.charCodeAt(0) - '0'.charCodeAt(0);
      } else if ('A' <= c && c <= 'Z') {
        return c.charCodeAt(0) - 'A'.charCodeAt(0) + 10;
      } else {
        switch (c) {
        case ' ' : return 36;
        case '$' : return 37;
        case '%' : return 38;
        case '*' : return 39;
        case '+' : return 40;
        case '-' : return 41;
        case '.' : return 42;
        case '/' : return 43;
        case ':' : return 44;
        default :
          throw 'illegal char :' + c;
        }
      }
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // qr8BitByte
  //---------------------------------------------------------------------

  var qr8BitByte = function(data) {

    var _mode = QRMode.MODE_8BIT_BYTE;
    var _data = data;
    var _bytes = qrcode.stringToBytes(data);

    var _this = {};

    _this.getMode = function() {
      return _mode;
    };

    _this.getLength = function(buffer) {
      return _bytes.length;
    };

    _this.write = function(buffer) {
      for (var i = 0; i < _bytes.length; i += 1) {
        buffer.put(_bytes[i], 8);
      }
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // qrKanji
  //---------------------------------------------------------------------

  var qrKanji = function(data) {

    var _mode = QRMode.MODE_KANJI;
    var _data = data;

    var stringToBytes = qrcode.stringToBytesFuncs['SJIS'];
    if (!stringToBytes) {
      throw 'sjis not supported.';
    }
    !function(c, code) {
      // self test for sjis support.
      var test = stringToBytes(c);
      if (test.length != 2 || ( (test[0] << 8) | test[1]) != code) {
        throw 'sjis not supported.';
      }
    }('\u53cb', 0x9746);

    var _bytes = stringToBytes(data);

    var _this = {};

    _this.getMode = function() {
      return _mode;
    };

    _this.getLength = function(buffer) {
      return ~~(_bytes.length / 2);
    };

    _this.write = function(buffer) {

      var data = _bytes;

      var i = 0;

      while (i + 1 < data.length) {

        var c = ( (0xff & data[i]) << 8) | (0xff & data[i + 1]);

        if (0x8140 <= c && c <= 0x9FFC) {
          c -= 0x8140;
        } else if (0xE040 <= c && c <= 0xEBBF) {
          c -= 0xC140;
        } else {
          throw 'illegal char at ' + (i + 1) + '/' + c;
        }

        c = ( (c >>> 8) & 0xff) * 0xC0 + (c & 0xff);

        buffer.put(c, 13);

        i += 2;
      }

      if (i < data.length) {
        throw 'illegal char at ' + (i + 1);
      }
    };

    return _this;
  };

  //=====================================================================
  // GIF Support etc.
  //

  //---------------------------------------------------------------------
  // byteArrayOutputStream
  //---------------------------------------------------------------------

  var byteArrayOutputStream = function() {

    var _bytes = [];

    var _this = {};

    _this.writeByte = function(b) {
      _bytes.push(b & 0xff);
    };

    _this.writeShort = function(i) {
      _this.writeByte(i);
      _this.writeByte(i >>> 8);
    };

    _this.writeBytes = function(b, off, len) {
      off = off || 0;
      len = len || b.length;
      for (var i = 0; i < len; i += 1) {
        _this.writeByte(b[i + off]);
      }
    };

    _this.writeString = function(s) {
      for (var i = 0; i < s.length; i += 1) {
        _this.writeByte(s.charCodeAt(i) );
      }
    };

    _this.toByteArray = function() {
      return _bytes;
    };

    _this.toString = function() {
      var s = '';
      s += '[';
      for (var i = 0; i < _bytes.length; i += 1) {
        if (i > 0) {
          s += ',';
        }
        s += _bytes[i];
      }
      s += ']';
      return s;
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // base64EncodeOutputStream
  //---------------------------------------------------------------------

  var base64EncodeOutputStream = function() {

    var _buffer = 0;
    var _buflen = 0;
    var _length = 0;
    var _base64 = '';

    var _this = {};

    var writeEncoded = function(b) {
      _base64 += String.fromCharCode(encode(b & 0x3f) );
    };

    var encode = function(n) {
      if (n < 0) {
        // error.
      } else if (n < 26) {
        return 0x41 + n;
      } else if (n < 52) {
        return 0x61 + (n - 26);
      } else if (n < 62) {
        return 0x30 + (n - 52);
      } else if (n == 62) {
        return 0x2b;
      } else if (n == 63) {
        return 0x2f;
      }
      throw 'n:' + n;
    };

    _this.writeByte = function(n) {

      _buffer = (_buffer << 8) | (n & 0xff);
      _buflen += 8;
      _length += 1;

      while (_buflen >= 6) {
        writeEncoded(_buffer >>> (_buflen - 6) );
        _buflen -= 6;
      }
    };

    _this.flush = function() {

      if (_buflen > 0) {
        writeEncoded(_buffer << (6 - _buflen) );
        _buffer = 0;
        _buflen = 0;
      }

      if (_length % 3 != 0) {
        // padding
        var padlen = 3 - _length % 3;
        for (var i = 0; i < padlen; i += 1) {
          _base64 += '=';
        }
      }
    };

    _this.toString = function() {
      return _base64;
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // base64DecodeInputStream
  //---------------------------------------------------------------------

  var base64DecodeInputStream = function(str) {

    var _str = str;
    var _pos = 0;
    var _buffer = 0;
    var _buflen = 0;

    var _this = {};

    _this.read = function() {

      while (_buflen < 8) {

        if (_pos >= _str.length) {
          if (_buflen == 0) {
            return -1;
          }
          throw 'unexpected end of file./' + _buflen;
        }

        var c = _str.charAt(_pos);
        _pos += 1;

        if (c == '=') {
          _buflen = 0;
          return -1;
        } else if (c.match(/^\s$/) ) {
          // ignore if whitespace.
          continue;
        }

        _buffer = (_buffer << 6) | decode(c.charCodeAt(0) );
        _buflen += 6;
      }

      var n = (_buffer >>> (_buflen - 8) ) & 0xff;
      _buflen -= 8;
      return n;
    };

    var decode = function(c) {
      if (0x41 <= c && c <= 0x5a) {
        return c - 0x41;
      } else if (0x61 <= c && c <= 0x7a) {
        return c - 0x61 + 26;
      } else if (0x30 <= c && c <= 0x39) {
        return c - 0x30 + 52;
      } else if (c == 0x2b) {
        return 62;
      } else if (c == 0x2f) {
        return 63;
      } else {
        throw 'c:' + c;
      }
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // gifImage (B/W)
  //---------------------------------------------------------------------

  var gifImage = function(width, height) {

    var _width = width;
    var _height = height;
    var _data = new Array(width * height);

    var _this = {};

    _this.setPixel = function(x, y, pixel) {
      _data[y * _width + x] = pixel;
    };

    _this.write = function(out) {

      //---------------------------------
      // GIF Signature

      out.writeString('GIF87a');

      //---------------------------------
      // Screen Descriptor

      out.writeShort(_width);
      out.writeShort(_height);

      out.writeByte(0x80); // 2bit
      out.writeByte(0);
      out.writeByte(0);

      //---------------------------------
      // Global Color Map

      // black
      out.writeByte(0x00);
      out.writeByte(0x00);
      out.writeByte(0x00);

      // white
      out.writeByte(0xff);
      out.writeByte(0xff);
      out.writeByte(0xff);

      //---------------------------------
      // Image Descriptor

      out.writeString(',');
      out.writeShort(0);
      out.writeShort(0);
      out.writeShort(_width);
      out.writeShort(_height);
      out.writeByte(0);

      //---------------------------------
      // Local Color Map

      //---------------------------------
      // Raster Data

      var lzwMinCodeSize = 2;
      var raster = getLZWRaster(lzwMinCodeSize);

      out.writeByte(lzwMinCodeSize);

      var offset = 0;

      while (raster.length - offset > 255) {
        out.writeByte(255);
        out.writeBytes(raster, offset, 255);
        offset += 255;
      }

      out.writeByte(raster.length - offset);
      out.writeBytes(raster, offset, raster.length - offset);
      out.writeByte(0x00);

      //---------------------------------
      // GIF Terminator
      out.writeString(';');
    };

    var bitOutputStream = function(out) {

      var _out = out;
      var _bitLength = 0;
      var _bitBuffer = 0;

      var _this = {};

      _this.write = function(data, length) {

        if ( (data >>> length) != 0) {
          throw 'length over';
        }

        while (_bitLength + length >= 8) {
          _out.writeByte(0xff & ( (data << _bitLength) | _bitBuffer) );
          length -= (8 - _bitLength);
          data >>>= (8 - _bitLength);
          _bitBuffer = 0;
          _bitLength = 0;
        }

        _bitBuffer = (data << _bitLength) | _bitBuffer;
        _bitLength = _bitLength + length;
      };

      _this.flush = function() {
        if (_bitLength > 0) {
          _out.writeByte(_bitBuffer);
        }
      };

      return _this;
    };

    var getLZWRaster = function(lzwMinCodeSize) {

      var clearCode = 1 << lzwMinCodeSize;
      var endCode = (1 << lzwMinCodeSize) + 1;
      var bitLength = lzwMinCodeSize + 1;

      // Setup LZWTable
      var table = lzwTable();

      for (var i = 0; i < clearCode; i += 1) {
        table.add(String.fromCharCode(i) );
      }
      table.add(String.fromCharCode(clearCode) );
      table.add(String.fromCharCode(endCode) );

      var byteOut = byteArrayOutputStream();
      var bitOut = bitOutputStream(byteOut);

      // clear code
      bitOut.write(clearCode, bitLength);

      var dataIndex = 0;

      var s = String.fromCharCode(_data[dataIndex]);
      dataIndex += 1;

      while (dataIndex < _data.length) {

        var c = String.fromCharCode(_data[dataIndex]);
        dataIndex += 1;

        if (table.contains(s + c) ) {

          s = s + c;

        } else {

          bitOut.write(table.indexOf(s), bitLength);

          if (table.size() < 0xfff) {

            if (table.size() == (1 << bitLength) ) {
              bitLength += 1;
            }

            table.add(s + c);
          }

          s = c;
        }
      }

      bitOut.write(table.indexOf(s), bitLength);

      // end code
      bitOut.write(endCode, bitLength);

      bitOut.flush();

      return byteOut.toByteArray();
    };

    var lzwTable = function() {

      var _map = {};
      var _size = 0;

      var _this = {};

      _this.add = function(key) {
        if (_this.contains(key) ) {
          throw 'dup key:' + key;
        }
        _map[key] = _size;
        _size += 1;
      };

      _this.size = function() {
        return _size;
      };

      _this.indexOf = function(key) {
        return _map[key];
      };

      _this.contains = function(key) {
        return typeof _map[key] != 'undefined';
      };

      return _this;
    };

    return _this;
  };

  var createDataURL = function(width, height, getPixel) {
    var gif = gifImage(width, height);
    for (var y = 0; y < height; y += 1) {
      for (var x = 0; x < width; x += 1) {
        gif.setPixel(x, y, getPixel(x, y) );
      }
    }

    var b = byteArrayOutputStream();
    gif.write(b);

    var base64 = base64EncodeOutputStream();
    var bytes = b.toByteArray();
    for (var i = 0; i < bytes.length; i += 1) {
      base64.writeByte(bytes[i]);
    }
    base64.flush();

    return 'data:image/gif;base64,' + base64;
  };

  //---------------------------------------------------------------------
  // returns qrcode function.

  return qrcode;
}();

// multibyte support
!function() {

  qrcode.stringToBytesFuncs['UTF-8'] = function(s) {
    // http://stackoverflow.com/questions/18729405/how-to-convert-utf8-string-to-byte-array
    function toUTF8Array(str) {
      var utf8 = [];
      for (var i=0; i < str.length; i++) {
        var charcode = str.charCodeAt(i);
        if (charcode < 0x80) utf8.push(charcode);
        else if (charcode < 0x800) {
          utf8.push(0xc0 | (charcode >> 6),
              0x80 | (charcode & 0x3f));
        }
        else if (charcode < 0xd800 || charcode >= 0xe000) {
          utf8.push(0xe0 | (charcode >> 12),
              0x80 | ((charcode>>6) & 0x3f),
              0x80 | (charcode & 0x3f));
        }
        // surrogate pair
        else {
          i++;
          // UTF-16 encodes 0x10000-0x10FFFF by
          // subtracting 0x10000 and splitting the
          // 20 bits of 0x0-0xFFFFF into two halves
          charcode = 0x10000 + (((charcode & 0x3ff)<<10)
            | (str.charCodeAt(i) & 0x3ff));
          utf8.push(0xf0 | (charcode >>18),
              0x80 | ((charcode>>12) & 0x3f),
              0x80 | ((charcode>>6) & 0x3f),
              0x80 | (charcode & 0x3f));
        }
      }
      return utf8;
    }
    return toUTF8Array(s);
  };

}();

(function (factory) {
  if (typeof define === 'function' && define.amd) {
      define([], factory);
  } else if (typeof exports === 'object') {
      module.exports = factory();
  }
}(function () {
    return qrcode;
}));
/* Poppins (SIL Open Font License 1.1, The Poppins Project Authors): the letters inside the saved PDFs */
self.PDFFONT={"b":{"n":"Poppins-Bold","u":" !\"#$%&'()*+,-./0123456789:;<=>?@ABCDEFGHIJKLMNOPQRSTUVWXYZ[\\]^_`abcdefghijklmnopqrstuvwxyz{|}~\u00a0\u00a1\u00a2\u00a3\u00a4\u00a5\u00a6\u00a7\u00a8\u00a9\u00aa\u00ab\u00ac\u00ad\u00ae\u00af\u00b0\u00b1\u00b2\u00b3\u00b4\u00b5\u00b6\u00b7\u00b8\u00b9\u00ba\u00bb\u00bc\u00bd\u00be\u00bf\u00c0\u00c1\u00c2\u00c3\u00c4\u00c5\u00c6\u00c7\u00c8\u00c9\u00ca\u00cb\u00cc\u00cd\u00ce\u00cf\u00d0\u00d1\u00d2\u00d3\u00d4\u00d5\u00d6\u00d7\u00d8\u00d9\u00da\u00db\u00dc\u00dd\u00de\u00df\u00e0\u00e1\u00e2\u00e3\u00e4\u00e5\u00e6\u00e7\u00e8\u00e9\u00ea\u00eb\u00ec\u00ed\u00ee\u00ef\u00f0\u00f1\u00f2\u00f3\u00f4\u00f5\u00f6\u00f7\u00f8\u00f9\u00fa\u00fb\u00fc\u00fd\u00fe\u00ff\u0100\u0101\u0102\u0103\u0104\u0105\u0106\u0107\u010a\u010b\u010c\u010d\u010e\u010f\u0110\u0111\u0112\u0113\u0114\u0115\u0116\u0117\u0118\u0119\u011a\u011b\u011e\u011f\u0120\u0121\u0122\u0123\u0128\u0129\u012a\u012b\u012c\u012d\u012e\u012f\u0130\u0131\u0136\u0137\u0139\u013a\u013b\u013c\u013d\u013e\u013f\u0140\u0141\u0142\u0143\u0144\u0145\u0146\u0147\u0148\u014c\u014d\u014e\u014f\u0150\u0151\u0152\u0153\u0154\u0155\u0156\u0157\u0158\u0159\u015a\u015b\u015e\u015f\u0160\u0161\u0162\u0163\u0164\u0165\u0168\u0169\u016a\u016b\u016c\u016d\u016e\u016f\u0170\u0171\u0172\u0173\u0174\u0175\u0176\u0177\u0178\u0179\u017a\u017b\u017c\u017d\u017e\u0218\u0219\u021a\u021b\u1e80\u1e81\u1e82\u1e83\u1e84\u1e85\u1ebc\u1ebd\u1ef2\u1ef3\u1ef8\u1ef9\u2013\u2014\u2018\u2019\u201a\u201c\u201d\u201e\u2020\u2021\u2022\u2026\u2030\u2039\u203a\u20ac\u2122\u2212","g":[1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30,31,32,33,34,35,36,37,38,39,40,41,42,43,44,45,46,47,48,49,50,51,52,53,54,55,56,57,58,59,60,61,62,63,64,65,66,67,68,69,70,71,72,73,74,75,76,77,78,79,80,81,82,83,84,85,86,87,88,89,90,91,92,93,94,95,96,97,98,99,100,101,102,103,104,105,106,107,108,109,110,111,112,113,114,115,116,117,118,119,120,121,122,123,124,125,126,127,128,129,130,131,132,133,134,135,136,137,138,139,140,141,142,143,144,145,146,147,148,149,150,151,152,153,154,155,156,157,158,159,160,161,162,163,164,165,166,167,168,169,170,171,172,173,174,175,176,177,178,179,180,181,182,183,184,185,186,187,188,189,190,191,192,193,194,195,196,197,198,199,200,201,202,203,204,205,206,207,208,209,210,211,212,213,214,215,216,217,218,219,220,221,222,223,224,225,226,227,228,229,230,231,232,233,234,235,236,237,238,239,240,241,242,243,244,245,246,247,248,249,250,251,252,253,254,255,256,257,258,259,260,261,262,263,264,265,266,267,268,269,270,271,272,273,274,275,276,277,278,279,280,281,282,283,284,285,286,287,288,289,290,291,292,293,294,295,296,297,298,299,300,301,302,310,311,312,313,314,315,316,317,318,319,320,321,322,323,324,325,326,327,328,329,330,331,332,333,334,335,336,337,338,339],"w":[212,392,411,904,658,870,798,221,477,477,534,628,287,580,282,453,652,376,571,605,677,650,637,535,648,615,284,347,551,696,541,538,1080,737,659,762,727,541,547,762,731,295,578,697,477,918,752,786,624,788,652,615,591,705,730,1052,715,671,596,510,802,510,709,780,291,679,679,605,679,616,360,679,674,295,294,618,295,1059,674,637,679,679,428,558,406,674,626,866,588,632,496,499,291,499,636,212,392,631,663,577,671,381,587,367,779,469,557,717,580,514,420,463,629,383,374,261,705,708,299,313,249,458,557,786,821,891,538,737,737,737,737,737,737,955,762,541,541,541,541,295,295,295,295,732,752,786,786,786,786,786,637,786,705,705,705,705,671,624,760,679,679,679,679,679,679,1069,605,616,616,616,616,321,321,321,321,640,674,637,637,637,637,637,611,629,674,674,674,674,632,679,632,737,679,737,679,737,679,762,605,762,605,762,605,727,834,732,692,541,616,541,616,541,616,541,616,541,616,762,679,762,679,764,679,295,321,295,321,295,321,295,295,295,321,720,618,477,295,479,295,523,474,477,381,485,321,752,674,778,674,752,674,786,637,786,637,786,637,1063,1041,652,428,668,428,652,428,615,558,615,558,615,558,591,406,591,408,705,674,705,674,705,674,705,674,705,674,705,674,1052,866,671,632,671,596,496,596,496,596,496,647,558,591,406,1052,866,1052,866,1052,866,541,616,671,632,671,632,695,930,314,314,292,541,541,520,654,654,501,760,1179,337,337,796,883,543],"l":21328,"z":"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","b":[-562,-606,2477,1108]},"s":{"n":"Poppins-SemiBold","u":" !\"#$%&'()*+,-./0123456789:;<=>?@ABCDEFGHIJKLMNOPQRSTUVWXYZ[\\]^_`abcdefghijklmnopqrstuvwxyz{|}~\u00a0\u00a1\u00a2\u00a3\u00a4\u00a5\u00a6\u00a7\u00a8\u00a9\u00aa\u00ab\u00ac\u00ad\u00ae\u00af\u00b0\u00b1\u00b2\u00b3\u00b4\u00b5\u00b6\u00b7\u00b8\u00b9\u00ba\u00bb\u00bc\u00bd\u00be\u00bf\u00c0\u00c1\u00c2\u00c3\u00c4\u00c5\u00c6\u00c7\u00c8\u00c9\u00ca\u00cb\u00cc\u00cd\u00ce\u00cf\u00d0\u00d1\u00d2\u00d3\u00d4\u00d5\u00d6\u00d7\u00d8\u00d9\u00da\u00db\u00dc\u00dd\u00de\u00df\u00e0\u00e1\u00e2\u00e3\u00e4\u00e5\u00e6\u00e7\u00e8\u00e9\u00ea\u00eb\u00ec\u00ed\u00ee\u00ef\u00f0\u00f1\u00f2\u00f3\u00f4\u00f5\u00f6\u00f7\u00f8\u00f9\u00fa\u00fb\u00fc\u00fd\u00fe\u00ff\u0100\u0101\u0102\u0103\u0104\u0105\u0106\u0107\u010a\u010b\u010c\u010d\u010e\u010f\u0110\u0111\u0112\u0113\u0114\u0115\u0116\u0117\u0118\u0119\u011a\u011b\u011e\u011f\u0120\u0121\u0122\u0123\u0128\u0129\u012a\u012b\u012c\u012d\u012e\u012f\u0130\u0131\u0136\u0137\u0139\u013a\u013b\u013c\u013d\u013e\u013f\u0140\u0141\u0142\u0143\u0144\u0145\u0146\u0147\u0148\u014c\u014d\u014e\u014f\u0150\u0151\u0152\u0153\u0154\u0155\u0156\u0157\u0158\u0159\u015a\u015b\u015e\u015f\u0160\u0161\u0162\u0163\u0164\u0165\u0168\u0169\u016a\u016b\u016c\u016d\u016e\u016f\u0170\u0171\u0172\u0173\u0174\u0175\u0176\u0177\u0178\u0179\u017a\u017b\u017c\u017d\u017e\u0218\u0219\u021a\u021b\u1e80\u1e81\u1e82\u1e83\u1e84\u1e85\u1ebc\u1ebd\u1ef2\u1ef3\u1ef8\u1ef9\u2013\u2014\u2018\u2019\u201a\u201c\u201d\u201e\u2020\u2021\u2022\u2026\u2030\u2039\u203a\u20ac\u2122\u2212","g":[1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30,31,32,33,34,35,36,37,38,39,40,41,42,43,44,45,46,47,48,49,50,51,52,53,54,55,56,57,58,59,60,61,62,63,64,65,66,67,68,69,70,71,72,73,74,75,76,77,78,79,80,81,82,83,84,85,86,87,88,89,90,91,92,93,94,95,96,97,98,99,100,101,102,103,104,105,106,107,108,109,110,111,112,113,114,115,116,117,118,119,120,121,122,123,124,125,126,127,128,129,130,131,132,133,134,135,136,137,138,139,140,141,142,143,144,145,146,147,148,149,150,151,152,153,154,155,156,157,158,159,160,161,162,163,164,165,166,167,168,169,170,171,172,173,174,175,176,177,178,179,180,181,182,183,184,185,186,187,188,189,190,191,192,193,194,195,196,197,198,199,200,201,202,203,204,205,206,207,208,209,210,211,212,213,214,215,216,217,218,219,220,221,222,223,224,225,226,227,228,229,230,231,232,233,234,235,236,237,238,239,240,241,242,243,244,245,246,247,248,249,250,251,252,253,254,255,256,257,258,259,260,261,262,263,264,265,266,267,268,269,270,271,272,273,274,275,276,277,278,279,280,281,282,283,284,285,286,287,288,289,290,291,292,293,294,295,296,297,298,299,300,301,302,310,311,312,313,314,315,316,317,318,319,320,321,322,323,324,325,326,327,328,329,330,331,332,333,334,335,336,337,338,339],"w":[238,354,364,887,654,829,778,195,485,485,518,674,254,583,260,486,646,362,574,599,661,644,640,548,643,626,263,324,584,738,567,538,1051,716,643,768,717,532,530,768,717,278,570,663,459,899,735,785,608,787,641,609,577,697,711,1024,686,636,576,497,756,496,680,790,271,678,678,602,678,617,345,678,661,278,278,584,278,1048,661,638,678,678,404,545,388,661,599,844,540,605,483,508,309,508,592,238,354,663,654,561,636,350,582,338,785,462,521,681,583,516,402,444,676,360,357,250,678,666,270,295,228,450,521,730,757,811,538,716,716,716,716,716,716,937,768,532,532,532,532,278,278,278,278,726,735,785,785,785,785,785,670,785,697,697,697,697,636,608,727,678,678,678,678,678,678,1077,602,617,617,617,617,290,290,290,290,638,661,638,638,638,638,638,648,634,661,661,661,661,605,678,605,716,678,716,678,716,678,768,602,768,602,768,602,717,806,726,684,532,617,532,617,532,617,532,617,532,617,768,678,768,678,769,678,278,290,278,290,278,290,278,278,278,290,673,584,459,278,460,278,491,449,459,345,463,290,735,661,747,661,735,661,785,638,785,638,785,638,1072,1052,641,404,649,404,641,404,609,545,609,545,609,545,577,388,577,391,697,661,697,661,697,661,697,661,697,661,697,661,1024,844,636,605,636,576,483,576,483,576,483,624,545,577,388,1024,844,1024,844,1024,844,532,617,636,605,636,605,702,927,275,275,251,477,477,454,617,617,480,695,1116,316,316,799,844,566],"l":21620,"z":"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","b":[-543,-593,2510,1091]},"i":{"n":"Poppins-SemiBoldItalic","u":" !\"#$%&'()*+,-./0123456789:;<=>?@ABCDEFGHIJKLMNOPQRSTUVWXYZ[\\]^_`abcdefghijklmnopqrstuvwxyz{|}~\u00a0\u00a1\u00a2\u00a3\u00a4\u00a5\u00a6\u00a7\u00a8\u00a9\u00aa\u00ab\u00ac\u00ad\u00ae\u00af\u00b0\u00b1\u00b2\u00b3\u00b4\u00b5\u00b6\u00b7\u00b8\u00b9\u00ba\u00bb\u00bc\u00bd\u00be\u00bf\u00c0\u00c1\u00c2\u00c3\u00c4\u00c5\u00c6\u00c7\u00c8\u00c9\u00ca\u00cb\u00cc\u00cd\u00ce\u00cf\u00d0\u00d1\u00d2\u00d3\u00d4\u00d5\u00d6\u00d7\u00d8\u00d9\u00da\u00db\u00dc\u00dd\u00de\u00df\u00e0\u00e1\u00e2\u00e3\u00e4\u00e5\u00e6\u00e7\u00e8\u00e9\u00ea\u00eb\u00ec\u00ed\u00ee\u00ef\u00f0\u00f1\u00f2\u00f3\u00f4\u00f5\u00f6\u00f7\u00f8\u00f9\u00fa\u00fb\u00fc\u00fd\u00fe\u00ff\u0100\u0101\u0102\u0103\u0104\u0105\u0106\u0107\u010a\u010b\u010c\u010d\u010e\u010f\u0110\u0111\u0112\u0113\u0114\u0115\u0116\u0117\u0118\u0119\u011a\u011b\u011e\u011f\u0120\u0121\u0122\u0123\u0128\u0129\u012a\u012b\u012c\u012d\u012e\u012f\u0130\u0131\u0136\u0137\u0139\u013a\u013b\u013c\u013d\u013e\u013f\u0140\u0141\u0142\u0143\u0144\u0145\u0146\u0147\u0148\u014c\u014d\u014e\u014f\u0150\u0151\u0152\u0153\u0154\u0155\u0156\u0157\u0158\u0159\u015a\u015b\u015e\u015f\u0160\u0161\u0162\u0163\u0164\u0165\u0168\u0169\u016a\u016b\u016c\u016d\u016e\u016f\u0170\u0171\u0172\u0173\u0174\u0175\u0176\u0177\u0178\u0179\u017a\u017b\u017c\u017d\u017e\u0218\u0219\u021a\u021b\u1e80\u1e81\u1e82\u1e83\u1e84\u1e85\u1ebc\u1ebd\u1ef2\u1ef3\u1ef8\u1ef9\u2013\u2014\u2018\u2019\u201a\u201c\u201d\u201e\u2020\u2021\u2022\u2026\u2030\u2039\u203a\u20ac\u2122\u2212","g":[1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30,31,32,33,34,35,36,37,38,39,40,41,42,43,44,45,46,47,48,49,50,51,52,53,54,55,56,57,58,59,60,61,62,63,64,65,66,67,68,69,70,71,72,73,74,75,76,77,78,79,80,81,82,83,84,85,86,87,88,89,90,91,92,93,94,95,96,97,98,99,100,101,102,103,104,105,106,107,108,109,110,111,112,113,114,115,116,117,118,119,120,121,122,123,124,125,126,127,128,129,130,131,132,133,134,135,136,137,138,139,140,141,142,143,144,145,146,147,148,149,150,151,152,153,154,155,156,157,158,159,160,161,162,163,164,165,166,167,168,169,170,171,172,173,174,175,176,177,178,179,180,181,182,183,184,185,186,187,188,189,190,191,192,193,194,195,196,197,198,199,200,201,202,203,204,205,206,207,208,209,210,211,212,213,214,215,216,217,218,219,220,221,222,223,224,225,226,227,228,229,230,231,232,233,234,235,236,237,238,239,240,241,242,243,244,245,246,247,248,249,250,251,252,253,254,255,256,257,258,259,260,261,262,263,264,265,266,267,268,269,270,271,272,273,274,275,276,277,278,279,280,281,282,283,284,285,286,287,288,289,290,291,292,293,294,295,296,297,298,299,300,301,302,310,311,312,313,314,315,316,317,318,319,320,321,322,323,324,325,326,327,328,329,330,331,332,333,334,335,336,337,338,339],"w":[268,354,364,887,654,765,790,195,485,485,518,674,255,583,260,486,646,362,574,599,661,644,640,548,643,626,263,324,584,738,567,538,1048,716,643,768,717,532,530,768,717,278,570,663,459,899,735,785,608,787,641,610,577,697,711,1024,686,636,576,497,547,496,680,790,271,678,678,602,678,617,345,678,661,278,278,584,278,1048,661,638,678,678,404,545,388,661,599,844,540,605,483,508,309,508,592,268,384,663,654,561,636,350,582,338,785,462,521,759,583,516,402,444,676,360,357,250,678,666,270,295,228,450,521,730,757,811,538,716,716,716,716,716,716,937,768,532,532,532,532,278,278,278,278,726,735,785,785,785,785,785,670,785,697,697,697,697,636,608,704,678,678,678,678,678,678,1077,602,617,617,617,617,290,290,290,290,638,661,638,638,638,638,638,648,634,661,661,661,661,605,678,605,716,678,716,678,716,678,768,602,768,602,768,602,717,806,726,684,532,617,532,617,532,617,532,617,532,617,768,678,768,678,769,678,278,290,278,290,278,290,278,278,278,290,673,584,459,278,460,278,491,449,459,349,463,290,735,661,747,661,735,661,785,638,785,638,785,638,1076,1052,641,404,649,404,641,404,610,545,610,545,610,545,577,388,577,391,697,661,697,661,697,661,697,661,697,661,697,661,1024,844,636,605,636,576,483,576,483,576,483,624,545,577,388,1024,844,1024,844,1024,844,532,617,636,605,636,605,702,927,275,275,253,480,480,460,617,617,480,695,1116,316,316,799,844,566],"l":23456,"z":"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","b":[-552,-593,2574,1091]}};

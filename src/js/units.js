const MM_PER_INCH = 25.4;

export const millimetersThresholds = [0.254, 1.27, 2.54, 3.81, 5.08, 10.16, 15.24, 20.32, 25.4, 31.75, 38.1, 44.45, 50.8, 63.5, 76.2, 88.9, 101.6, 114.3, 127, 139.7, 152.4, 165.1, 177.8, 203.2];
export const millimetersDefaultColors = [[0,236,236,255],[0,200,240,255],[0,160,255,255],[0,60,255,255],[0,255,0,255],[0,220,0,255],[0,190,0,255],[0,141,0,255],[255,255,0,255],[240,210,0,255],[231,180,0,255],[200,120,0,255],[255,160,160,255],[255,60,60,255],[230,0,0,255],[180,0,0,255],[255,0,255,255],[217,0,217,255],[164,0,164,255],[120,0,120,255],[255,255,255,255],[192,192,255,255],[192,255,255,255],[0,0,0,255]];

export function mmToInches(mm) {
    return mm / MM_PER_INCH;
}

export function inchesToMm(inches) {
    return inches * MM_PER_INCH;
}

// Inches to 2 decimals; a positive value too small to show is "<0.01"
export function formatInches(inches) {
    const text = inches.toFixed(2);
    return inches > 0 && Number(text) === 0 ? '<0.01' : text;
}

export function formatMmAsInches(mm) {
    return formatInches(mmToInches(mm));
}

// Index into millimetersDefaultColors for a rainfall total, or -1 for no fill
export function colorIndexFor(mm) {
    for (let i = millimetersThresholds.length - 1; i >= 0; i--) {
        if (mm >= millimetersThresholds[i]) return i;
    }
    return -1;
}

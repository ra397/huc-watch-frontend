const MM_PER_INCH = 25.4;

export const millimetersThresholds = [0.254, 1.27, 2.54, 3.81, 5.08, 10.16, 15.24, 20.32, 25.4, 31.75, 38.1, 44.45, 50.8, 63.5, 76.2, 88.9, 101.6, 114.3, 127, 139.7, 152.4, 165.1, 177.8, 203.2];

export const millimetersDefaultColors = [[51,160,44,255],[64,176,54,255],[77,192,64,255],[90,208,73,255],[106,222,82,255],[136,227,87,255],[167,231,91,255],[198,236,96,255],[228,241,100,255],[255,243,104,255],[255,231,103,255],[254,219,101,255],[254,206,100,255],[254,194,99,255],[253,181,98,255],[251,167,94,255],[247,149,85,255],[242,131,77,255],[238,114,69,255],[233,96,61,255],[229,78,53,255],[207,58,42,255],[184,39,32,255],[162,19,21,255]];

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

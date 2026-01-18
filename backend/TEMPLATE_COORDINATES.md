# PDF Template Coordinate Configuration

The PDF generator uses the existing `vakalatnama.pdf` template and fills it with extracted data using text overlays.

## Adjusting Coordinates

The text positions in `backend/src/pdfGenerator.ts` are estimates. You may need to adjust them based on your actual template layout.

### How to Find Correct Coordinates

1. Open `vakalatnama.pdf` in a PDF viewer
2. Note the positions where each field should appear
3. PDF coordinates use bottom-left as origin (0,0)
4. A4 page size is typically 595 x 842 points (width x height)

### Current Coordinate Estimates

In `fillTemplatePDF()` function, adjust these values:

- **Court Name**: `x: 150, y: height - 100`
- **Case Number**: `x: 150, y: yPosition` (adjusts dynamically)
- **Client Name**: `x: 150, y: yPosition`
- **Client Address**: `x: 150, y: yPosition` (multi-line)
- **Opponent Name**: `x: 150, y: yPosition`
- **Advocate Name**: `x: 150, y: yPosition`
- **Client Signature**: `x: 50, y: 100`
- **Advocate Signature**: `x: width - 200, y: 100`

### Alternative: Use PDF Form Fields

If your `vakalatnama.pdf` has form fields, you can use `pdf-lib`'s form field API instead:

```typescript
const form = pdfDoc.getForm();
form.getTextField('court_name').setText(data.court_name);
form.getTextField('case_number').setText(data.case_number);
// etc.
```

### Testing

1. Generate a test PDF with sample data
2. Compare with your template
3. Adjust coordinates in `fillTemplatePDF()` function
4. Repeat until alignment is correct


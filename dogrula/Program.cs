// Üretilen dosyaları Microsoft'un Open XML SDK doğrulayıcısından geçirir.
using DocumentFormat.OpenXml; using DocumentFormat.OpenXml.Packaging; using DocumentFormat.OpenXml.Validation;
int bad = 0; var v = new OpenXmlValidator(FileFormatVersions.Microsoft365);
foreach (var f in Directory.GetFiles(args[0])) {
  var e = Path.GetExtension(f); if (e is not (".xlsx" or ".docx" or ".pptx")) continue;
  try {
    using OpenXmlPackage p = e == ".xlsx" ? SpreadsheetDocument.Open(f, false) : e == ".docx" ? WordprocessingDocument.Open(f, false) : PresentationDocument.Open(f, false);
    var errs = v.Validate(p).ToList(); Console.WriteLine($"DOGRULA {Path.GetFileName(f)}: {errs.Count} hata"); if (errs.Count > 0) bad++;
    foreach (var x in errs.GroupBy(x => x.Description).Take(8)) Console.WriteLine($"DOGRULA   {x.Count()}x {x.First().Part?.Uri} {x.First().Path?.XPath} {x.Key}");
  } catch (Exception x) { bad++; Console.WriteLine($"DOGRULA {Path.GetFileName(f)}: ACILMADI {x.Message}"); }
}
return bad > 0 ? 1 : 0;

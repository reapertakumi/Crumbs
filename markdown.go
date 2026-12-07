package main

import (
	"html"
	"net/url"
	"regexp"
	"strconv"
	"strings"
)

// Saved page text is kept as Markdown: headings, lists, links, bold and
// italics, quotes and code blocks survive, so the reader can show the page
// formatted. Search reads the same text, so words on the page still match.

var (
	mdPre        = regexp.MustCompile(`(?is)<pre\b[^>]*>(.*?)</pre\s*>`)
	mdHeading    = regexp.MustCompile(`(?is)<h([1-6])\b[^>]*>(.*?)</h[1-6]\s*>`)
	mdLink       = regexp.MustCompile(`(?is)<a\b([^>]*)>(.*?)</a\s*>`)
	mdHref       = regexp.MustCompile(`(?is)\bhref\s*=\s*("([^"]*)"|'([^']*)'|([^\s>]+))`)
	mdBold       = regexp.MustCompile(`(?is)<(strong|b)\b[^>]*>(.*?)</(?:strong|b)\s*>`)
	mdItalic     = regexp.MustCompile(`(?is)<(em|i)\b[^>]*>(.*?)</(?:em|i)\s*>`)
	mdCode       = regexp.MustCompile(`(?is)<code\b[^>]*>(.*?)</code\s*>`)
	mdQuoteOpen  = regexp.MustCompile(`(?i)<blockquote\b[^>]*>`)
	mdQuoteClose = regexp.MustCompile(`(?i)</blockquote\s*>`)
	mdItem       = regexp.MustCompile(`(?i)<li\b[^>]*>`)
	mdBr         = regexp.MustCompile(`(?i)<br\b[^>]*>`)
	mdItemEnd    = regexp.MustCompile(`(?i)</li\s*>`)
	mdBlockEnd   = regexp.MustCompile(`(?i)</?(p|div|ul|ol|tr|table|section|article|header|figure|figcaption|dl|dd|dt)\b[^>]*>|<hr\b[^>]*>`)
	mdKeep       = regexp.MustCompile(`\x00(\d+)\x00`)
)

// pageMarkdown turns a page into Markdown. base resolves relative links.
func pageMarkdown(doc string, base *url.URL) string {
	low := strings.ToLower(doc)
	for _, tag := range []string{"<article", "<main"} {
		if i := strings.Index(low, tag); i >= 0 {
			end := "</" + tag[1:] + ">"
			if j := strings.LastIndex(low, end); j > i {
				doc = doc[i : j+len(end)]
				break
			}
		}
	}
	s := reComment.ReplaceAllString(doc, " ")
	s = reDropBlocks.ReplaceAllString(s, " ")

	// Code blocks are set aside so nothing below touches them.
	var kept []string
	keep := func(v string) string {
		kept = append(kept, v)
		return "\x00" + strconv.Itoa(len(kept)-1) + "\x00"
	}
	s = mdPre.ReplaceAllStringFunc(s, func(m string) string {
		code := html.UnescapeString(reAnyTag.ReplaceAllString(mdPre.FindStringSubmatch(m)[1], ""))
		code = strings.Trim(code, "\n")
		if strings.TrimSpace(code) == "" {
			return " "
		}
		return "\n\n" + keep("```\n"+code+"\n```") + "\n\n"
	})
	s = mdCode.ReplaceAllStringFunc(s, func(m string) string {
		t := strings.TrimSpace(html.UnescapeString(reAnyTag.ReplaceAllString(mdCode.FindStringSubmatch(m)[1], "")))
		if t == "" || strings.Contains(t, "`") {
			return t
		}
		return keep("`" + t + "`")
	})
	inline := func(re *regexp.Regexp, mark string) {
		s = re.ReplaceAllStringFunc(s, func(m string) string {
			inner := re.FindStringSubmatch(m)[2]
			t := strings.TrimSpace(reAnyTag.ReplaceAllString(inner, ""))
			if t == "" {
				return inner
			}
			return " " + mark + strings.TrimSpace(inner) + mark + " "
		})
	}
	inline(mdBold, "**")
	inline(mdItalic, "*")
	s = mdLink.ReplaceAllStringFunc(s, func(m string) string {
		p := mdLink.FindStringSubmatch(m)
		text := strings.TrimSpace(reSpaces.ReplaceAllString(reAnyTag.ReplaceAllString(p[2], " "), " "))
		h := mdHref.FindStringSubmatch(p[1])
		if text == "" || h == nil {
			return " " + text + " "
		}
		ref := h[2] + h[3] + h[4]
		u, err := base.Parse(html.UnescapeString(strings.TrimSpace(ref)))
		if err != nil || (u.Scheme != "http" && u.Scheme != "https") {
			return " " + text + " "
		}
		return " " + keep("["+strings.NewReplacer("[", "(", "]", ")").Replace(html.UnescapeString(text))+"]("+strings.ReplaceAll(u.String(), ")", "%29")+")") + " "
	})
	s = mdHeading.ReplaceAllStringFunc(s, func(m string) string {
		p := mdHeading.FindStringSubmatch(m)
		t := strings.TrimSpace(reSpaces.ReplaceAllString(reAnyTag.ReplaceAllString(strings.ReplaceAll(p[2], "\n", " "), " "), " "))
		if t == "" {
			return "\n\n"
		}
		n, _ := strconv.Atoi(p[1])
		return "\n\n" + strings.Repeat("#", n) + " " + t + "\n\n"
	})
	s = mdQuoteOpen.ReplaceAllString(s, "\n\n\x01")
	s = mdQuoteClose.ReplaceAllString(s, "\x02\n\n")
	s = mdItemEnd.ReplaceAllString(s, " ")
	s = mdItem.ReplaceAllString(s, "\n- ")
	s = mdBr.ReplaceAllString(s, "\n")
	s = mdBlockEnd.ReplaceAllString(s, "\n\n")
	s = reAnyTag.ReplaceAllString(s, " ")
	s = html.UnescapeString(s)

	var out []string
	blank, quote := false, false
	for _, line := range strings.Split(s, "\n") {
		if strings.Contains(line, "\x01") {
			quote = true
			line = strings.ReplaceAll(line, "\x01", "")
		}
		closes := strings.Contains(line, "\x02")
		line = strings.ReplaceAll(line, "\x02", "")
		line = strings.TrimSpace(reSpaces.ReplaceAllString(line, " "))
		line = strings.ReplaceAll(line, "** **", " ")
		if line == "" || line == "-" || line == "**" || line == "*" {
			if !blank && len(out) > 0 {
				out = append(out, "")
			}
			blank = true
		} else {
			if quote {
				line = "> " + line
			}
			out = append(out, line)
			blank = false
		}
		if closes {
			quote = false
		}
	}
	md := strings.TrimSpace(strings.Join(out, "\n"))
	return mdKeep.ReplaceAllStringFunc(md, func(m string) string {
		i, _ := strconv.Atoi(mdKeep.FindStringSubmatch(m)[1])
		if i < len(kept) {
			return kept[i]
		}
		return ""
	})
}

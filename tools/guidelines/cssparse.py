"""Small CSS parser used by build.py: rules with their @media/@supports context and source spans."""
import re, collections, json, sys
AT_RECURSE=('@media','@supports','@container')
def parse(css, base=0, prefix=(), out=None, parent=None):
    """returns list of dict(prefix, sel, body, start, end) with absolute spans, and media spans"""
    if out is None: out=[]
    i=0
    while i<len(css):
        # skip whitespace/comments
        m=re.match(r'(\s|/\*.*?\*/)+', css[i:], re.S)
        if m: i+=m.end(); continue
        j=css.find('{',i)
        if j<0: break
        sel=' '.join(re.sub(r'/\*.*?\*/','',css[i:j],flags=re.S).split())
        d=1;k=j+1
        while d:
            c=css[k]
            if c=='{':d+=1
            elif c=='}':d-=1
            k+=1
        body=css[j+1:k-1]
        if sel.startswith(AT_RECURSE):
            node=dict(kind='group',prefix=prefix,sel=sel,start=base+i,end=base+k,children=[])
            out.append(node)
            parse(body, base+j+1, prefix+(sel,), node['children'])
        else:
            nb=' '.join(re.sub(r'/\*.*?\*/','',body,flags=re.S).split())
            out.append(dict(kind='rule',prefix=prefix,sel=sel,body=nb,start=base+i,end=base+k,raw=css[i:k]))
        i=k
    return out
def flat(nodes):
    for n in nodes:
        if n['kind']=='rule': yield n
        else: yield from flat(n['children'])
def style_of(t):
    m=re.search(r'<style[^>]*>(.*?)</style>',t,re.S); return m.start(1),m.group(1)

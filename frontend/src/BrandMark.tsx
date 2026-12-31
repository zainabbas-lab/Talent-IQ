export function BrandMark({className="brand-mark"}:{className?:string}){
  return <span className={className} aria-label="PureLogics" role="img">
    <svg viewBox="0 0 40 40" aria-hidden="true">
      <path d="M8 8h24v5H13v5h15a5 5 0 0 1 0 10H13v4H8v-9h20v-5H8z" fill="currentColor"/>
      <path d="M28 27h5v5h-5z" fill="#fff" opacity=".92"/>
    </svg>
  </span>;
}

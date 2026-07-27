currently the map display is pretty well built and informative. it's basic function is solid and can be used to plot and display sections of the course as well as coordinate tags that jobs can be attached to and be used to see and map polygons, lines and points that are attached to specific categories, tags andparts of the course. I think that my final goal for the map is much more complicated, it may require building out a custom display system that is rather complex. This may be one of the biggest and most important portions of the application. 

My final goal for the map is a visually apealling and functionally 3d map of the golf course that includes numerous points of data. First and foremost a data structure that contains all the relevant information topographically on the map. Mentally My visualization of this comes to initially a map/graph, a 2d structure that contains coordinates (x,y) and a piece of data, so that being a height. The granularity that I have access to in terms of a topographical map will be the determinant of that. If there is access to a digital representation of the map that may be the best way to go about converting and creating this "topographic" data type (otherwise will have to build an application to either scan or draw it). My hopes for this may be honestly too much but possibly a map of data where each data point contains a dictionary of information (type -> value, Height -> value, grass -> value, etc) might be too complex and simply to computationally heavy to properly visualize but if it were possible or if there was a more efficient way of doing it that would be best. I need this to be able to run as well as be able to easilly manipulate the data and plot points on a layer of the map. 

this is a good structure for the map: 

Course
│
├── Terrain (DEM / Height Map)
│
├── Imagery (Orthophotos)
│
├── Feature Layers
│     ├── Greens
│     ├── Fairways
│     ├── Rough
│     ├── Bunkers
│     ├── Water
│     ├── Trees
│     ├── Cart Paths
│     ├── Buildings
│     ├── Utilities
│     └── Irrigation
│
├── Operational Layers
│     ├── Jobs
│     ├── Equipment
│     ├── Staff
│     ├── Hazards
│     └── Temporary Closures
│
├── Environmental Layers
│     ├── Soil Moisture
│     ├── Sun Exposure
│     ├── Drainage
│     ├── NDVI
│     └── Weather
│
└── Analytics
      ├── Slope
      ├── Distances
      ├── Heat Maps
      ├── Traffic
      └── Historical Playback

